<?php

namespace Filament\Schemas\Expressions;

/**
 * Builds a `When` condition on one field. Start it with `When::field('path')`.
 */
class FieldCondition
{
    public function __construct(
        protected string $path,
    ) {}

    public function is(mixed $value): When
    {
        return $this->make('is', ['value' => When::normalizeValue($value)]);
    }

    public function isNot(mixed $value): When
    {
        return $this->make('isNot', ['value' => When::normalizeValue($value)]);
    }

    /**
     * @param  array<mixed>  $values
     */
    public function in(array $values): When
    {
        return $this->make('in', ['values' => array_values(When::normalizeValue($values))]);
    }

    /**
     * @param  array<mixed>  $values
     */
    public function notIn(array $values): When
    {
        return $this->make('notIn', ['values' => array_values(When::normalizeValue($values))]);
    }

    public function filled(): When
    {
        return $this->make('filled');
    }

    public function blank(): When
    {
        return $this->make('blank');
    }

    public function truthy(): When
    {
        return $this->make('truthy');
    }

    public function falsy(): When
    {
        return $this->make('falsy');
    }

    public function gt(int | float | string $value): When
    {
        return $this->make('gt', ['value' => $value]);
    }

    public function gte(int | float | string $value): When
    {
        return $this->make('gte', ['value' => $value]);
    }

    public function lt(int | float | string $value): When
    {
        return $this->make('lt', ['value' => $value]);
    }

    public function lte(int | float | string $value): When
    {
        return $this->make('lte', ['value' => $value]);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    protected function make(string $type, array $attributes = []): When
    {
        return app(When::class, ['expression' => ['type' => $type, 'field' => $this->path, ...$attributes]]);
    }
}
