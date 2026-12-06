<?php

namespace Filament\Inertia\Embedded;

use Closure;
use Filament\Forms\Components\Field;
use Filament\Inertia\Component;
use Filament\Inertia\Forms\TableSelectHost;
use Filament\Inertia\Hosts\HostLifecycle;
use Filament\Inertia\Serializers\PageSerializer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Pagination\AbstractPaginator;

/**
 * The tables of `TableSelect` fields (and of the `TableSelect` in a `ModalTableSelect`'s modal) in `->react()` panels.
 * The browser keeps the table's state and sends it with each request for the table, through the page's `component`
 * endpoint (`TableSelect::getTableForJs($tableState)`), which resolves the field in the rebuilt schema (or in the
 * restored modal) and authorises it as for any field; nothing is kept in the URL, cookies or the session.
 */
class TableSelects
{
    /**
     * The table state the browser may send, by name, as a page's table keeps it in the query string. Anything else in
     * the body is ignored.
     */
    public const STATE_KEYS = ['search', 'sort', 'filters', 'perPage', 'page'];

    /**
     * The field's table as data, built for the state the browser sent, or `null` when the field is not served by the
     * Inertia driver.
     *
     * @param  array<string, mixed>  $properties
     * @param  array<string, mixed>  $tableState
     * @return ?array<string, mixed>
     */
    public function serialize(Field $field, array $properties, array $tableState): ?array
    {
        $host = $this->build($field, $properties, $tableState);

        if (! $host) {
            return null;
        }

        // Laravel's paginator reads the page from the request's query string, which belongs to the page's own table;
        // the field's table reads it from its host while it is serialised, as Livewire's pagination does.
        $pageName = $host->getTablePaginationPageName();
        $previousResolver = Closure::bind(fn (): ?Closure => AbstractPaginator::$currentPageResolver, null, AbstractPaginator::class)();

        AbstractPaginator::currentPageResolver(fn (string $name = 'page'): int | string => ($name === $pageName)
            ? $host->getPage($pageName)
            : ($previousResolver ? $previousResolver($name) : 1));

        try {
            return app(PageSerializer::class)->serializeTable($host);
        } finally {
            if ($previousResolver) {
                AbstractPaginator::currentPageResolver($previousResolver);
            }
        }
    }

    /**
     * The table's own query, without the browser's search and filters, for validating a submitted selection.
     *
     * @param  array<string, mixed>  $properties
     */
    public function query(Field $field, array $properties): ?Builder
    {
        return $this->build($field, $properties)?->getTable()->getQuery();
    }

    /**
     * @param  array<string, mixed>  $properties
     * @param  array<string, mixed>  $tableState
     */
    public function build(Field $field, array $properties, array $tableState = []): ?TableSelectHost
    {
        if (! ($field->getHost() instanceof Component)) {
            return null;
        }

        $state = $this->sanitizeState($tableState);

        /** @var TableSelectHost $host */
        $host = app(HostLifecycle::class)->mount(
            TableSelectHost::class,
            isEmbedded: true,
            properties: $properties,
            // The state is read as a page's table reads its query string, with the same type checks.
            queryString: Request::create('/', 'GET', collect($state)->except('page')->all()),
        );

        $host->paginators[$host->getTablePaginationPageName()] = $state['page'] ?? 1;

        return $host;
    }

    /**
     * Keeps the whitelisted keys, each only with a value of the shape a page's table accepts from its query string:
     * strings for the search and sort, a map for the filters, a positive whole number (or `all`) for the records per
     * page, and a positive whole number for the page.
     *
     * @param  array<string, mixed>  $tableState
     * @return array<string, mixed>
     */
    public function sanitizeState(array $tableState): array
    {
        $state = [];

        foreach (static::STATE_KEYS as $key) {
            if (! array_key_exists($key, $tableState)) {
                continue;
            }

            $value = $tableState[$key];

            $isAccepted = match ($key) {
                'search', 'sort' => is_string($value),
                'filters' => is_array($value),
                'perPage' => ($value === 'all') || (filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) !== false),
                'page' => filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) !== false,
                default => false,
            };

            if (! $isAccepted) {
                continue;
            }

            $state[$key] = match ($key) {
                'perPage' => ($value === 'all') ? 'all' : (string) $value,
                'page' => (int) $value,
                default => $value,
            };
        }

        return $state;
    }
}
