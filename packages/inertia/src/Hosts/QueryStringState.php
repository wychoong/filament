<?php

namespace Filament\Inertia\Hosts;

use Illuminate\Http\Request;
use ReflectionClass;
use ReflectionNamedType;
use ReflectionProperty;
use ReflectionUnionType;

/**
 * Fills a host's public properties from the query string, as Livewire does for properties with the
 * `#[Url]` attribute, so table search, sort, filters and tabs live in the URL with the same parameter
 * names (`?search=…&sort=title:asc&filters[…]`). The attribute is read by name, so this works without
 * Livewire installed.
 *
 * The Inertia driver also keeps the table's records per page (`perPage`), grouping (`group=status:desc`, or
 * `none` for no grouping) and whether its records are being reordered (`reordering=1`) in the URL, which Livewire
 * keeps in the component's state (a list page's Livewire table keeps the last one in the URL too).
 */
class QueryStringState
{
    public const URL_ATTRIBUTE = 'Livewire\\Attributes\\Url';

    /**
     * Properties kept in the URL by the Inertia driver only, with their parameter names.
     *
     * @var array<string, string>
     */
    public const EXTRA_PROPERTIES = [
        // A page's own table keeps its search, sort and filters in the URL even without `#[Url]` (which only list
        // pages carry), as the browser has no other place to keep them between requests.
        'tableSearch' => 'search',
        'tableSort' => 'sort',
        'tableFilters' => 'filters',
        'tableRecordsPerPage' => 'perPage',
        'tableGrouping' => 'group',
        'isTableReordering' => 'reordering',
    ];

    /**
     * The table state an embedded host keeps in the URL, under its prefix.
     *
     * @var array<string, string>
     */
    public const EMBEDDED_TABLE_PROPERTIES = [
        'tableSearch' => 'search',
        'tableSort' => 'sort',
        'tableFilters' => 'filters',
        'tableGrouping' => 'group',
        'isTableReordering' => 'reordering',
    ];

    /**
     * The state an embedded chart widget keeps in the URL, under its prefix: its filter select's value.
     *
     * @var array<string, string>
     */
    public const EMBEDDED_WIDGET_PROPERTIES = [
        'filter' => 'filter',
    ];

    /**
     * @var array<class-string, array<string, string>>
     */
    protected static array $cache = [];

    public function apply(object $host, Request $request, string $prefix = ''): void
    {
        foreach (static::getParameters($host, $prefix) as $property => $parameter) {
            if (! $request->query->has($parameter)) {
                continue;
            }

            $value = $request->query->all()[$parameter];

            [$isAccepted, $value] = ($property === 'tableRecordsPerPage')
                ? $this->normalizeRecordsPerPage($value)
                : $this->normalize(new ReflectionProperty($host, $property), $value);

            if (! $isAccepted) {
                continue;
            }

            $host->{$property} = $value;
        }
    }

    /**
     * The query string parameter of each property kept in the URL.
     *
     * @return array<string, string>
     */
    public static function getParameters(object $host, string $prefix = ''): array
    {
        $parameters = static::$cache[$host::class] ??= static::resolveParameters($host);

        if ($prefix === '') {
            return $parameters;
        }

        // An embedded table (a relation manager's) keeps its state in the URL under a prefix, as a list page's
        // table does without one, even though its properties carry no `#[Url]` attribute in Livewire.
        foreach ([...static::EMBEDDED_TABLE_PROPERTIES, ...static::EMBEDDED_WIDGET_PROPERTIES] as $property => $parameter) {
            if (property_exists($host, $property) && (! array_key_exists($property, $parameters))) {
                $parameters[$property] = $parameter;
            }
        }

        return array_map(fn (string $parameter): string => $prefix . $parameter, $parameters);
    }

    /**
     * @return array<string, string>
     */
    protected static function resolveParameters(object $host): array
    {
        $parameters = [];

        foreach ((new ReflectionClass($host))->getProperties(ReflectionProperty::IS_PUBLIC) as $property) {
            if ($property->isStatic()) {
                continue;
            }

            foreach ($property->getAttributes() as $attribute) {
                if ($attribute->getName() !== static::URL_ATTRIBUTE) {
                    continue;
                }

                $arguments = $attribute->getArguments();
                $parameters[$property->getName()] = $arguments['as'] ?? $arguments[0] ?? $property->getName();
            }
        }

        foreach (static::EXTRA_PROPERTIES as $property => $parameter) {
            if (property_exists($host, $property) && (! array_key_exists($property, $parameters))) {
                $parameters[$property] = $parameter;
            }
        }

        return $parameters;
    }

    /**
     * Records per page are a positive whole number, or `all`, as the per-page select offers.
     *
     * @return array{0: bool, 1: int | string | null}
     */
    protected function normalizeRecordsPerPage(mixed $value): array
    {
        if ($value === 'all') {
            return [true, 'all'];
        }

        if (is_string($value) && (filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) !== false)) {
            return [true, (int) $value];
        }

        return [false, null];
    }

    /**
     * Whether a value from the query string fits the property's type, and the value cast to it: arrays
     * only for array properties, and scalars for the others, so a crafted URL cannot cause an error.
     *
     * @return array{0: bool, 1: mixed}
     */
    protected function normalize(ReflectionProperty $property, mixed $value): array
    {
        $type = $property->getType();

        if ($type === null) {
            // An untyped property takes an array only when its default value is one, or its docblock
            // declares it `mixed` or an array, as the default action properties (`?actionArguments[…]`) do.
            $acceptsArrays = ($property->hasDefaultValue() && is_array($property->getDefaultValue()))
                || (bool) preg_match('/@var\s+\??(mixed|array)\b/', (string) $property->getDocComment());

            return [is_array($value) ? $acceptsArrays : is_scalar($value), $value];
        }

        $types = match (true) {
            $type instanceof ReflectionNamedType => [$type->getName()],
            $type instanceof ReflectionUnionType => array_map(fn (ReflectionNamedType $type): string => $type->getName(), array_filter($type->getTypes(), fn ($type): bool => $type instanceof ReflectionNamedType)),
            default => [],
        };

        if (is_array($value)) {
            return [in_array('array', $types, true) || in_array('mixed', $types, true), $value];
        }

        if (! is_scalar($value)) {
            return [false, null];
        }

        foreach ($types as $typeName) {
            if (in_array($typeName, ['string', 'mixed'], true)) {
                return [true, (string) $value];
            }

            if (($typeName === 'int') && (filter_var($value, FILTER_VALIDATE_INT) !== false)) {
                return [true, (int) $value];
            }

            if (($typeName === 'bool') && in_array($value, ['0', '1', 'true', 'false'], true)) {
                return [true, in_array($value, ['1', 'true'], true)];
            }
        }

        return [false, null];
    }
}
