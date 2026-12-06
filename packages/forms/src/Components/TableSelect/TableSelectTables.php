<?php

namespace Filament\Forms\Components\TableSelect;

use Closure;
use Filament\Forms\Components\Field;
use Illuminate\Database\Eloquent\Builder;

/**
 * How a front-end driver other than Livewire gives `TableSelect` and `ModalTableSelect` their table. Livewire renders
 * a nested `TableSelectLivewireComponent` instead and registers nothing here. The Inertia driver registers both
 * callbacks, which build a host for the field's table on the server from the field's own configuration (never from
 * the request) and answer `null` for a field its driver does not serve, so a Livewire field is never affected.
 */
class TableSelectTables
{
    /**
     * @var ?Closure(Field, array<string, mixed>, array<string, mixed>): ?array<string, mixed>
     */
    protected static ?Closure $serializeUsing = null;

    /**
     * @var ?Closure(Field, array<string, mixed>): ?Builder
     */
    protected static ?Closure $queryUsing = null;

    /**
     * @param  ?Closure(Field, array<string, mixed>, array<string, mixed>): ?array<string, mixed>  $callback  given the
     *                                                                                                        field, its host properties and the table's state (search, sort, filters, page, records per page) sent by the browser, returns the table's front-end array
     */
    public static function serializeUsing(?Closure $callback): void
    {
        static::$serializeUsing = $callback;
    }

    /**
     * @param  ?Closure(Field, array<string, mixed>): ?Builder  $callback  given the field and its host properties,
     *                                                                     returns the table's own query (without the browser's search or filters), which a submitted selection must stay within
     */
    public static function queryUsing(?Closure $callback): void
    {
        static::$queryUsing = $callback;
    }

    /**
     * @param  array<string, mixed>  $properties
     * @param  array<string, mixed>  $tableState
     * @return ?array<string, mixed>
     */
    public static function serialize(Field $field, array $properties, array $tableState = []): ?array
    {
        return static::$serializeUsing ? (static::$serializeUsing)($field, $properties, $tableState) : null;
    }

    /**
     * @param  array<string, mixed>  $properties
     */
    public static function query(Field $field, array $properties): ?Builder
    {
        return static::$queryUsing ? (static::$queryUsing)($field, $properties) : null;
    }

    /**
     * A validation rule that refuses a selection naming any record the table's own query does not return, when a
     * driver gives the field its table query; otherwise the rule passes everything (Livewire's behaviour).
     *
     * @param  Closure(): array<string, mixed>  $getProperties
     */
    public static function makeSelectionRule(Field $field, Closure $getProperties): Closure
    {
        return static function (string $attribute, mixed $value, Closure $fail) use ($field, $getProperties): void {
            $keys = array_values(array_unique(array_map(
                'strval',
                array_filter(is_array($value) ? $value : [$value], fn (mixed $key): bool => is_scalar($key) && filled($key)),
            )));

            if (($keys === []) || (! static::$queryUsing)) {
                return;
            }

            $query = static::query($field, $getProperties());

            if (! $query) {
                return;
            }

            $found = $query
                ->whereKey($keys)
                ->pluck($query->getModel()->getQualifiedKeyName())
                ->map(fn (mixed $key): string => (string) $key)
                ->unique()
                ->all();

            if (array_diff($keys, $found) !== []) {
                $fail(__('validation.in', ['attribute' => $field->getValidationAttribute()]));
            }
        };
    }
}
