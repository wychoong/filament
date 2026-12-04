<?php

namespace Filament\Schemas\Expressions;

use BackedEnum;
use Filament\Schemas\Components\Component;
use LogicException;
use UnitEnum;

/**
 * A condition on other fields' state that both the server and the browser can evaluate.
 *
 * Pass it to `visible()`, `hidden()` or `disabled()`. The server evaluates it against the schema's state
 * as it evaluates a closure, and a JavaScript front end evaluates the same condition as the user types,
 * without a request. Field paths are relative to the component's container, as with `$get()`.
 *
 * ```php
 * TextInput::make('company_name')->visible(When::field('type')->is('company'));
 * TextInput::make('vat')->visible(When::all(When::field('type')->is('company'), When::field('country')->isNot('US')));
 * ```
 */
class When
{
    /**
     * @param  array<string, mixed>  $expression
     */
    public function __construct(
        protected array $expression,
    ) {}

    public static function field(string $path): FieldCondition
    {
        return app(FieldCondition::class, ['path' => $path]);
    }

    public static function all(When ...$conditions): static
    {
        return app(static::class, ['expression' => ['type' => 'and', 'conditions' => $conditions]]);
    }

    public static function any(When ...$conditions): static
    {
        return app(static::class, ['expression' => ['type' => 'or', 'conditions' => $conditions]]);
    }

    public function and(When ...$conditions): static
    {
        return static::all($this, ...$conditions);
    }

    public function or(When ...$conditions): static
    {
        return static::any($this, ...$conditions);
    }

    public function not(): static
    {
        return app(static::class, ['expression' => ['type' => 'not', 'condition' => $this]]);
    }

    /**
     * Evaluates the condition on the server, reading state as `$get()` does for the component.
     */
    public function isSatisfiedFor(Component $component): bool
    {
        $get = $component->makeGetUtility();

        return match ($this->expression['type']) {
            'and' => collect($this->expression['conditions'])->every(fn (When $condition): bool => $condition->isSatisfiedFor($component)),
            'or' => collect($this->expression['conditions'])->contains(fn (When $condition): bool => $condition->isSatisfiedFor($component)),
            'not' => ! $this->expression['condition']->isSatisfiedFor($component),
            default => static::evaluateFieldCondition($this->expression, $get($this->expression['field'])),
        };
    }

    /**
     * The condition as the browser evaluates it, with field paths resolved to absolute state paths.
     *
     * @return array<string, mixed>
     */
    public function toFrontendArray(Component $component): array
    {
        return match ($this->expression['type']) {
            'and', 'or' => [
                'type' => $this->expression['type'],
                'conditions' => array_map(fn (When $condition): array => $condition->toFrontendArray($component), $this->expression['conditions']),
            ],
            'not' => [
                'type' => 'not',
                'condition' => $this->expression['condition']->toFrontendArray($component),
            ],
            default => [
                ...$this->expression,
                'field' => $component->resolveRelativeStatePath($this->expression['field']),
            ],
        };
    }

    /**
     * @param  array<string, mixed>  $expression
     */
    protected static function evaluateFieldCondition(array $expression, mixed $state): bool
    {
        $state = static::normalizeValue($state);

        return match ($expression['type']) {
            'is' => static::looselyEquals($state, $expression['value']),
            'isNot' => ! static::looselyEquals($state, $expression['value']),
            'in' => collect($expression['values'])->contains(fn (mixed $value): bool => static::looselyEquals($state, $value)),
            'notIn' => ! collect($expression['values'])->contains(fn (mixed $value): bool => static::looselyEquals($state, $value)),
            'filled' => filled($state),
            'blank' => blank($state),
            'truthy' => (bool) $state,
            'falsy' => ! $state,
            'gt' => static::compare($state, $expression['value']) > 0,
            'gte' => static::compare($state, $expression['value']) >= 0,
            'lt' => static::compare($state, $expression['value']) < 0,
            'lte' => static::compare($state, $expression['value']) <= 0,
            default => throw new LogicException("Unknown condition type [{$expression['type']}]."),
        };
    }

    /**
     * Compares as the browser does (`looselyEquals()` in `core/expressions.ts`): blank values are equal,
     * booleans compare by truthiness, other scalars compare as strings.
     */
    protected static function looselyEquals(mixed $left, mixed $right): bool
    {
        if ($left === $right) {
            return true;
        }

        if (($left === null) || ($right === null)) {
            return blank($left) && blank($right);
        }

        if (is_bool($left) || is_bool($right)) {
            return ((bool) $left) === ((bool) $right);
        }

        if (is_array($left) || is_array($right)) {
            return json_encode($left) === json_encode($right);
        }

        return ((string) $left) === ((string) $right);
    }

    protected static function compare(mixed $left, mixed $right): int
    {
        if (is_numeric($left) && is_numeric($right)) {
            return $left <=> $right;
        }

        return strcmp((string) $left, (string) $right);
    }

    public static function normalizeValue(mixed $value): mixed
    {
        if ($value instanceof BackedEnum) {
            return $value->value;
        }

        if ($value instanceof UnitEnum) {
            return $value->name;
        }

        if (is_array($value)) {
            return array_map(static::normalizeValue(...), $value);
        }

        return $value;
    }
}
