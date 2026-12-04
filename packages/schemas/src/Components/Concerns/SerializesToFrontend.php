<?php

namespace Filament\Schemas\Components\Concerns;

use Filament\Schemas\Schema;
use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Enums\Width;
use Filament\Support\Frontend\Frontend;
use Illuminate\View\ComponentAttributeBag;

/**
 * Turns a schema component into the plain array a JavaScript front end renders.
 *
 * The front end looks its component up by the component's view name, the same name Blade uses: the
 * `$view` of a component that has one, otherwise the name its embedded HTML can be overridden with
 * (`$publishedViewOverrideCheckPath`), otherwise its class. A class therefore works with either front
 * end without changes; a name the React registry does not know is shown as a placeholder in the browser.
 */
trait SerializesToFrontend
{
    /**
     * The name the front end looks the component up by.
     */
    #[Unexposed]
    public function getFrontendType(): string
    {
        if ($this->hasView()) {
            return $this->getView();
        }

        return $this->getPublishedViewOverrideCheckPath() ?? static::class;
    }

    /**
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function toFrontendArray(): array
    {
        return [
            'type' => $this->getFrontendType(),
            'key' => $this->getKey(isAbsolute: true),
            'statePath' => filled($this->getStatePath(isAbsolute: false)) ? $this->getStatePath() : null,
            'gridColumn' => $this->getFrontendGridColumnAttributes(),
            'maxWidth' => ($maxWidth = $this->getMaxWidth()) instanceof Width ? "fi-width-{$maxWidth->value}" : $maxWidth,
            'isGridContainer' => $this->isGridContainer(),
            'isLiberatedFromContainerGrid' => $this->isLiberatedFromContainerGrid(),
            'visibility' => $this->getFrontendVisibility(),
            'props' => [
                ...$this->getFrontendProps(),
                ...$this->getFrontendViewData(),
            ],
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
     * The data passed with `view()` or `viewData()`, sent as the `viewData` prop when it is plain data.
     * Values that are not plain data (models, closures' results that are objects, views) are left out,
     * and their keys are listed in `omittedViewData`, so the front end never receives an object.
     *
     * @return array<string, mixed>
     */
    protected function getFrontendViewData(): array
    {
        if (! $this->hasView()) {
            return [];
        }

        $viewData = [];
        $omittedKeys = [];

        foreach ($this->getViewData() as $key => $value) {
            if (Frontend::isPlainData($value)) {
                $viewData[$key] = $value;
            } else {
                $omittedKeys[] = $key;
            }
        }

        return array_filter([
            'viewData' => $viewData,
            'omittedViewData' => $omittedKeys,
        ]);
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

    #[Unexposed]
    public function hasFrontendVisibilityCondition(): bool
    {
        return $this->getFrontendVisibility() !== null;
    }
}
