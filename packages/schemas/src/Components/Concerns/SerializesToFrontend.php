<?php

namespace Filament\Schemas\Components\Concerns;

use Closure;
use Filament\Schemas\Schema;
use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Enums\Width;
use Illuminate\View\ComponentAttributeBag;

/**
 * Turns a schema component into the plain array a JavaScript front end renders.
 *
 * Each built-in component names its front-end component in `getDefaultFrontendComponent()`. A custom
 * component names its own with `$frontendComponent` (the counterpart of `$view`). A component with only
 * a Blade view is sent as `missing`, so the front end can show that it is not available.
 */
trait SerializesToFrontend
{
    protected string | Closure | null $frontendComponent = null;

    public function frontendComponent(string | Closure | null $component): static
    {
        $this->frontendComponent = $component;

        return $this;
    }

    #[Unexposed]
    public function getFrontendComponent(): ?string
    {
        return $this->evaluate($this->frontendComponent) ?? $this->getDefaultFrontendComponent();
    }

    #[Unexposed]
    public function getDefaultFrontendComponent(): ?string
    {
        return null;
    }

    /**
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function toFrontendArray(): array
    {
        $frontendComponent = $this->getFrontendComponent();

        return [
            'type' => $frontendComponent ?? 'missing',
            'key' => $this->getKey(isAbsolute: true),
            'statePath' => filled($this->getStatePath(isAbsolute: false)) ? $this->getStatePath() : null,
            'gridColumn' => $this->getFrontendGridColumnAttributes(),
            'maxWidth' => ($maxWidth = $this->getMaxWidth()) instanceof Width ? "fi-width-{$maxWidth->value}" : $maxWidth,
            'isGridContainer' => $this->isGridContainer(),
            'isLiberatedFromContainerGrid' => $this->isLiberatedFromContainerGrid(),
            'visibility' => $this->getFrontendVisibility(),
            'props' => ($frontendComponent === null)
                ? ['class' => static::class, 'view' => $this->getView()]
                : $this->getFrontendProps(),
            'schemas' => $this->getFrontendChildSchemas(),
        ];
    }

    /**
     * The grid classes and styles, built by the same `gridColumn()` attribute helper as the Blade output.
     *
     * @return array{class: ?string, style: ?string}
     */
    protected function getFrontendGridColumnAttributes(): array
    {
        $attributes = (new ComponentAttributeBag)->gridColumn($this->getColumnSpan(), $this->getColumnStart(), $this->getColumnOrder());

        return [
            'class' => $attributes->get('class'),
            'style' => $attributes->get('style'),
        ];
    }

    /**
     * Props for the front-end component, named after the PHP getters (`getLabel()` becomes `label`).
     *
     * @return array<string, mixed>
     */
    protected function getFrontendProps(): array
    {
        return [];
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    protected function getFrontendChildSchemas(): array
    {
        return collect($this->getChildSchemas(withHidden: true))
            ->map(fn (Schema $schema): array => $schema->toFrontendArray())
            ->all();
    }

    /**
     * A condition the browser evaluates against the form state, or `null` when the component is
     * always visible once sent. See `Filament\Schemas\Expressions\When`.
     *
     * @return array<string, mixed> | null
     */
    protected function getFrontendVisibility(): ?array
    {
        return null;
    }

    #[Unexposed]
    public function hasFrontendVisibilityCondition(): bool
    {
        return $this->getFrontendVisibility() !== null;
    }
}
