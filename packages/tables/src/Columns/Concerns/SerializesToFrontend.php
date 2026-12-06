<?php

namespace Filament\Tables\Columns\Concerns;

use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Components\ViewComponent;
use Filament\Support\Enums\Alignment;
use Filament\Support\Frontend\Frontend;
use ReflectionMethod;

/**
 * Turns a column into plain data a JavaScript front end renders: its configuration once per table
 * (`toFrontendArray()`), and the data of each of its cells (`toFrontendCellArray()`), evaluated per record
 * exactly as the column's embedded HTML evaluates it.
 *
 * The front end looks its component up by the column's view name: the `$view` of a column that has one
 * (such as a `ViewColumn`), otherwise the class whose embedded HTML renders it, so a subclass that does
 * not change the HTML (`BadgeColumn`, `BooleanColumn`, or an application's own `TextColumn` subclass)
 * uses the component of the class it extends. A name the React registry does not know is shown as a
 * placeholder in each cell.
 */
trait SerializesToFrontend
{
    /**
     * The name the front end looks the column up by.
     */
    #[Unexposed]
    public function getFrontendType(): string
    {
        if ($this->hasView()) {
            return $this->getView();
        }

        if (filled($publishedViewOverrideCheckPath = $this->getPublishedViewOverrideCheckPath())) {
            return $publishedViewOverrideCheckPath;
        }

        $embeddedHtmlClass = (new ReflectionMethod($this, 'toEmbeddedHtml'))->getDeclaringClass()->getName();

        return ($embeddedHtmlClass === ViewComponent::class) ? static::class : $embeddedHtmlClass;
    }

    /**
     * The column's configuration, sent once per table: what the header and the layout need.
     *
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function toFrontendArray(): array
    {
        $alignment = $this->getAlignment();
        $width = $this->getWidth();

        $headerAttributes = $this->getExtraHeaderAttributeBag()
            ->class([
                'fi-ta-header-cell',
                'fi-ta-header-cell-' . str($this->getName())->camel()->kebab(),
                'fi-growable' => blank($width) && $this->canGrow(default: false),
                'fi-wrapped' => $this->canHeaderWrap(),
                ($alignment instanceof Alignment) ? "fi-align-{$alignment->value}" : (is_string($alignment) ? $alignment : ''),
                (filled($hiddenFrom = $this->getHiddenFrom()) ? "{$hiddenFrom}:fi-hidden" : ''),
                (filled($visibleFrom = $this->getVisibleFrom()) ? "{$visibleFrom}:fi-visible" : ''),
            ])
            ->style([
                ('width: ' . e($width)) => filled($width),
            ]);

        return [
            'type' => $this->getFrontendType(),
            'kind' => 'column',
            'name' => $this->getName(),
            'label' => Frontend::text($this->getLabel()),
            'attributes' => Frontend::attributes($headerAttributes),
            'alignment' => ($alignment instanceof Alignment) ? $alignment->value : $alignment,
            'width' => $width,
            'canGrow' => $this->canGrow(default: false),
            'canHeaderWrap' => $this->canHeaderWrap(),
            'headerTooltip' => Frontend::text($this->getHeaderTooltip()),
            'isSortable' => $this->isSortable(),
            'isSearchable' => $this->isSearchable(),
            'isToggleable' => $this->isToggleable(),
            'isToggledHiddenByDefault' => $this->isToggledHiddenByDefault(),
            'props' => $this->getFrontendProps(),
        ];
    }

    /**
     * The data of the column's cell for the current record. The record, its key and the row loop must be
     * set on the column first, as for `toHtml()`. State that is lazy loaded in Blade is evaluated now.
     *
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function toFrontendCellArray(): array
    {
        $wasRenderingLazyLoadedState = $this->isRenderingLazyLoadedState;
        $this->isRenderingLazyLoadedState = true;

        try {
            return [
                'name' => $this->getName(),
                ...Frontend::attributes($this->getCellAttributeBag()),
                'props' => $this->getFrontendCellProps(),
            ];
        } finally {
            $this->isRenderingLazyLoadedState = $wasRenderingLazyLoadedState;
        }
    }

    /**
     * Configuration of the column's front-end component that is the same for every record.
     *
     * @return array<string, mixed>
     */
    protected function getFrontendProps(): array
    {
        return [];
    }

    /**
     * What the column's front-end component displays in the cell of the current record. Only what is
     * displayed is sent: never the record or its other attributes. Empty for columns without a front-end
     * component, whose cells show a placeholder.
     *
     * @return array<string, mixed>
     */
    protected function getFrontendCellProps(): array
    {
        if (! $this->hasView()) {
            return [];
        }

        // A column with its own `$view` is an application's component: it gets the record's state, as plain data.
        return ['state' => Frontend::value($this->getState())];
    }
}
