<?php

namespace Filament\Schemas\Components\Concerns;

use Closure;
use Filament\Schemas\Components\Component;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Contracts\HasSchemas;
use Filament\Schemas\Expressions\When;
use Filament\Support\Enums\Operation;
use Filament\Support\RawJs;
use Illuminate\Support\Arr;

trait CanBeHidden
{
    protected bool | Closure $isHidden = false;

    protected bool | Closure $isVisible = true;

    protected string | Closure | null $visibleJs = null;

    protected string | Closure | null $hiddenJs = null;

    protected ?When $visibleWhen = null;

    protected ?When $hiddenWhen = null;

    protected static bool $isIgnoringClientVisibilityConditions = false;

    protected static bool $isCachingVisibility = false;

    /**
     * @var array<string, bool>
     */
    protected static array $visibilityCache = [];

    /**
     * @var array<int, object>
     */
    protected static array $visibilityCacheObjects = [];

    /**
     * A `When` condition is evaluated by the server and, in a JavaScript front end, by the browser as the
     * user types. `RawJs` is only evaluated by the browser, as `hiddenJs()` is.
     */
    public function hidden(bool | Closure | When | RawJs $condition = true): static
    {
        if ($condition instanceof When) {
            $this->hiddenWhen = $condition;

            return $this;
        }

        if ($condition instanceof RawJs) {
            return $this->hiddenJs((string) $condition);
        }

        if ($this->isHidden instanceof Closure) {
            unset(static::$visibilityCache[spl_object_id($this) . '.hidden.' . spl_object_id($this->isHidden)]);
        }

        $this->isHidden = $condition;

        return $this;
    }

    /**
     * @param  string | Operation | array<string | Operation>  $operations
     */
    public function hiddenOn(string | Operation | array $operations): static
    {
        $this->hidden(static function (HasSchemas $livewire, string $operation) use ($operations): bool {
            foreach (Arr::wrap($operations) as $hiddenOperation) {
                if ($hiddenOperation instanceof Operation) {
                    $hiddenOperation = $hiddenOperation->value;
                }

                if ($hiddenOperation === $operation || $livewire instanceof $hiddenOperation) {
                    return true;
                }
            }

            return false;
        });

        return $this;
    }

    public function hiddenWhenAllChildComponentsHidden(): static
    {
        $this->hidden(static function (Component $component): bool {
            foreach ($component->getChildSchemas(withHidden: true) as $childSchema) {
                foreach ($childSchema->getComponents(withHidden: false) as $childComponent) {
                    return false;
                }
            }

            return true;
        });

        return $this;
    }

    /**
     * @param  string | array<string>  $paths
     */
    public function whenTruthy(string | array $paths): static
    {
        $paths = Arr::wrap($paths);

        $this->hidden(static function (Get $get) use ($paths): bool {
            foreach ($paths as $path) {
                if (! $get($path)) {
                    return true;
                }
            }

            return false;
        });

        return $this;
    }

    /**
     * @param  string | array<string>  $paths
     */
    public function whenFalsy(string | array $paths): static
    {
        $paths = Arr::wrap($paths);

        $this->hidden(static function (Get $get) use ($paths): bool {
            foreach ($paths as $path) {
                if ((bool) $get($path)) {
                    return true;
                }
            }

            return false;
        });

        return $this;
    }

    /**
     * A `When` condition is evaluated by the server and, in a JavaScript front end, by the browser as the
     * user types. `RawJs` is only evaluated by the browser, as `visibleJs()` is.
     */
    public function visible(bool | Closure | When | RawJs $condition = true): static
    {
        if ($condition instanceof When) {
            $this->visibleWhen = $condition;

            return $this;
        }

        if ($condition instanceof RawJs) {
            return $this->visibleJs((string) $condition);
        }

        if ($this->isVisible instanceof Closure) {
            unset(static::$visibilityCache[spl_object_id($this) . '.visible.' . spl_object_id($this->isVisible)]);
        }

        $this->isVisible = $condition;

        return $this;
    }

    /**
     * @param  string | Operation | array<string | Operation>  $operations
     */
    public function visibleOn(string | Operation | array $operations): static
    {
        $this->visible(static function (HasSchemas $livewire, string $operation) use ($operations): bool {
            foreach (Arr::wrap($operations) as $visibleOperation) {
                if ($visibleOperation instanceof Operation) {
                    $visibleOperation = $visibleOperation->value;
                }

                if ($visibleOperation === $operation || $livewire instanceof $visibleOperation) {
                    return true;
                }
            }

            return false;
        });

        return $this;
    }

    public function isHidden(): bool
    {
        if ((! static::$isIgnoringClientVisibilityConditions) && $this->isHiddenByWhenCondition()) {
            return true;
        }

        if (static::isVisibilityCacheEnabled()) {
            $componentKey = spl_object_id($this);
            static::$visibilityCacheObjects[$componentKey] = $this;

            if ($this->isHidden instanceof Closure) {
                static::$visibilityCacheObjects[spl_object_id($this->isHidden)] = $this->isHidden;
                $hiddenClosureKey = $componentKey . '.hidden.' . spl_object_id($this->isHidden);

                if (! static::hasVisibilityCacheKey($hiddenClosureKey)) {
                    static::setVisibilityCacheValue(
                        $hiddenClosureKey,
                        ! $this->evaluate($this->isHidden),
                    );
                }

                if (! static::getVisibilityCacheValue($hiddenClosureKey)) {
                    return true;
                }
            } elseif ($this->isHidden) {
                return true;
            }

            if ($this->isVisible instanceof Closure) {
                static::$visibilityCacheObjects[spl_object_id($this->isVisible)] = $this->isVisible;
                $visibleClosureKey = $componentKey . '.visible.' . spl_object_id($this->isVisible);

                if (! static::hasVisibilityCacheKey($visibleClosureKey)) {
                    static::setVisibilityCacheValue(
                        $visibleClosureKey,
                        (bool) $this->evaluate($this->isVisible)
                    );
                }

                return ! static::getVisibilityCacheValue($visibleClosureKey);
            }

            return ! $this->isVisible;
        }

        if ($this->evaluate($this->isHidden)) {
            return true;
        }

        return ! $this->evaluate($this->isVisible);
    }

    public function isVisible(): bool
    {
        return ! $this->isHidden();
    }

    protected function isHiddenByWhenCondition(): bool
    {
        if ($this->hiddenWhen?->isSatisfiedFor($this)) {
            return true;
        }

        return $this->visibleWhen && (! $this->visibleWhen->isSatisfiedFor($this));
    }

    /**
     * Whether the component is hidden by a condition that the browser cannot evaluate. A component that is
     * only hidden by a `When` condition is still sent to a JavaScript front end, which shows it once the
     * condition changes.
     */
    public function isHiddenIgnoringClientConditions(): bool
    {
        $wasIgnoringClientVisibilityConditions = static::$isIgnoringClientVisibilityConditions;
        static::$isIgnoringClientVisibilityConditions = true;

        try {
            return $this->isHidden();
        } finally {
            static::$isIgnoringClientVisibilityConditions = $wasIgnoringClientVisibilityConditions;
        }
    }

    /**
     * @return array<string, mixed> | null
     */
    protected function getFrontendVisibility(): ?array
    {
        $conditions = [];

        if ($this->visibleWhen) {
            $conditions[] = $this->visibleWhen->toFrontendArray($this);
        }

        if ($this->hiddenWhen) {
            $conditions[] = ['type' => 'not', 'condition' => $this->hiddenWhen->toFrontendArray($this)];
        }

        $containerStatePath = $this->getContainer()->getStatePath();
        $statePath = filled($this->getStatePath(isAbsolute: false)) ? $this->getStatePath() : null;

        if (filled($visibleJs = $this->getVisibleJs())) {
            $conditions[] = ['type' => 'js', 'expression' => $visibleJs, 'containerStatePath' => $containerStatePath, 'statePath' => $statePath];
        }

        if (filled($hiddenJs = $this->getHiddenJs())) {
            $conditions[] = ['type' => 'not', 'condition' => ['type' => 'js', 'expression' => $hiddenJs, 'containerStatePath' => $containerStatePath, 'statePath' => $statePath]];
        }

        return match (count($conditions)) {
            0 => null,
            1 => $conditions[0],
            default => ['type' => 'and', 'conditions' => $conditions],
        };
    }

    public function visibleJs(string | Closure | null $condition): static
    {
        // Security: This JavaScript is evaluated on the client via `eval()`.
        // Never pass user input — only developer-defined expressions.

        $this->visibleJs = $condition;

        return $this;
    }

    public function hiddenJs(string | Closure | null $condition): static
    {
        // Security: This JavaScript is evaluated on the client via `eval()`.
        // Never pass user input — only developer-defined expressions.

        $this->hiddenJs = $condition;

        return $this;
    }

    public function getVisibleJs(): ?string
    {
        return $this->evaluate($this->visibleJs);
    }

    public function getHiddenJs(): ?string
    {
        return $this->evaluate($this->hiddenJs);
    }

    public static function isVisibilityCacheEnabled(): bool
    {
        return static::$isCachingVisibility;
    }

    public static function getVisibilityCacheValue(string $key): bool
    {
        return static::$visibilityCache[$key] ?? false;
    }

    public static function setVisibilityCacheValue(string $key, bool $value): void
    {
        static::$visibilityCache[$key] = $value;
    }

    public static function hasVisibilityCacheKey(string $key): bool
    {
        return array_key_exists($key, static::$visibilityCache);
    }

    public static function enableVisibilityCache(): void
    {
        static::$isCachingVisibility = true;
        static::$visibilityCache = [];
        static::$visibilityCacheObjects = [];
    }

    public static function disableVisibilityCache(): void
    {
        static::$isCachingVisibility = false;
        static::$visibilityCache = [];
        static::$visibilityCacheObjects = [];
    }

    /**
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T
     */
    public static function withVisibilityCache(callable $callback): mixed
    {
        $wasEnabled = static::isVisibilityCacheEnabled();

        if (! $wasEnabled) {
            static::enableVisibilityCache();
        }

        try {
            return $callback();
        } finally {
            if (! $wasEnabled) {
                static::disableVisibilityCache();
            }
        }
    }
}
