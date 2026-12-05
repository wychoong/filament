<?php

namespace Filament\Inertia\Http;

use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Which action a request opens or runs, read from its `_action` field: the action's name, its context,
 * its arguments and, for a modal form, its form data, with the chain of parent actions it is nested in
 * (root first). Each level is resolved and authorised again by the page, so nothing here is trusted;
 * this class only checks that the request has the right shape, and refuses anything else with `400`.
 *
 * A `GET` sends the field as a JSON string in the query string (so argument and record key types survive),
 * a `POST` as an object in its body:
 *
 * ```json
 * {"name": "postpone", "context": {"table": true, "recordKey": 5}, "arguments": {}, "data": {"days": 2},
 *  "parents": [{"name": "…", "context": {}, "arguments": {}, "data": {}}]}
 * ```
 */
class ActionIdentity
{
    public const FIELD = '_action';

    /**
     * The context keys Filament gives an action (`Action::getContext()`), plus the user menu, whose
     * items the Inertia driver resolves from the panel. Filament's own `mountedFromUrl` is never
     * accepted from a request.
     */
    public const CONTEXT_KEYS = ['recordKey', 'table', 'bulk', 'schemaComponent', 'userMenu', 'relationManager', 'widget'];

    public const BOOLEAN_CONTEXT_KEYS = ['table', 'bulk', 'userMenu'];

    /**
     * Far deeper than any real stack of nested modals, as Filament's own limit for mounted actions.
     */
    public const MAX_LEVELS = 20;

    /**
     * @param  array<array{name: string, arguments: array<string, mixed>, context: array<string, mixed>, data: array<string, mixed>}>  $levels
     */
    final public function __construct(
        protected array $levels,
    ) {}

    public static function hasIdentity(Request $request): bool
    {
        return $request->has(static::FIELD);
    }

    public static function fromRequest(Request $request): static
    {
        $action = static::decode($request->input(static::FIELD));

        if (! is_array($action)) {
            throw new HttpException(400, 'The action is invalid.');
        }

        $parents = $action['parents'] ?? [];

        if ((! is_array($parents)) || (! array_is_list($parents)) || (count($parents) >= static::MAX_LEVELS)) {
            throw new HttpException(400, 'The parent actions are invalid.');
        }

        return new static([
            ...array_map(static::normalizeLevel(...), $parents),
            static::normalizeLevel($action),
        ]);
    }

    /**
     * Decodes a field sent as JSON in a query string. A field sent in a body is already decoded.
     */
    public static function decode(mixed $value): mixed
    {
        if (! is_string($value)) {
            return $value;
        }

        $decoded = json_decode($value, associative: true);

        return (json_last_error() === JSON_ERROR_NONE) ? $decoded : null;
    }

    /**
     * @return array{name: string, arguments: array<string, mixed>, context: array<string, mixed>, data: array<string, mixed>}
     */
    protected static function normalizeLevel(mixed $level): array
    {
        if ((! is_array($level)) || (! is_string($level['name'] ?? null)) || blank($level['name'])) {
            throw new HttpException(400, 'An action has no name.');
        }

        foreach (['arguments', 'context', 'data'] as $key) {
            if (array_key_exists($key, $level) && ($level[$key] !== null) && (! is_array($level[$key]))) {
                throw new HttpException(400, "The action's {$key} are invalid.");
            }
        }

        return [
            'name' => $level['name'],
            'arguments' => $level['arguments'] ?? [],
            'context' => static::normalizeContext($level['context'] ?? []),
            'data' => $level['data'] ?? [],
        ];
    }

    /**
     * @param  array<mixed>  $context
     * @return array<string, mixed>
     */
    protected static function normalizeContext(array $context): array
    {
        $normalized = [];

        foreach ($context as $key => $value) {
            if (! in_array($key, static::CONTEXT_KEYS, strict: true)) {
                throw new HttpException(400, "The action context [{$key}] is not accepted.");
            }

            if (in_array($key, static::BOOLEAN_CONTEXT_KEYS, strict: true)) {
                $value = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);

                if ($value === null) {
                    throw new HttpException(400, "The action context [{$key}] must be a boolean.");
                }

                if ($value) {
                    $normalized[$key] = true;
                }

                continue;
            }

            if ($key === 'recordKey') {
                if ((! is_string($value)) && (! is_int($value))) {
                    throw new HttpException(400, 'The record key must be a string or an integer.');
                }

                $normalized[$key] = $value;

                continue;
            }

            if ((! is_string($value)) || blank($value)) {
                throw new HttpException(400, "The action context [{$key}] must be a string.");
            }

            $normalized[$key] = $value;
        }

        return $normalized;
    }

    /**
     * Every level, root first, as entries of Filament's `$mountedActions`.
     *
     * @return array<array{name: string, arguments: array<string, mixed>, context: array<string, mixed>, data: array<string, mixed>}>
     */
    public function getLevels(): array
    {
        return $this->levels;
    }

    /**
     * @return array<array{name: string, arguments: array<string, mixed>, context: array<string, mixed>, data: array<string, mixed>}>
     */
    public function getParents(): array
    {
        return array_slice($this->levels, 0, -1);
    }

    /**
     * @return array{name: string, arguments: array<string, mixed>, context: array<string, mixed>, data: array<string, mixed>}
     */
    public function getAction(): array
    {
        return $this->levels[array_key_last($this->levels)];
    }

    /**
     * The key of the relation manager the action belongs to, from the root level's context.
     */
    public function getRelationManager(): ?string
    {
        return $this->levels[0]['context']['relationManager'] ?? null;
    }

    /**
     * The key of the widget the action belongs to, from the root level's context.
     */
    public function getWidget(): ?string
    {
        return $this->levels[0]['context']['widget'] ?? null;
    }

    public function isUserMenuAction(): bool
    {
        return (bool) ($this->levels[0]['context']['userMenu'] ?? false);
    }
}
