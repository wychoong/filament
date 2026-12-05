<?php

namespace Filament\Tables\Columns;

use Filament\Support\Components\Contracts\HasEmbeddedView;
use Filament\Support\Concerns\CanBeCopied;
use Filament\Support\Concerns\CanWrap;
use Filament\Support\Enums\Alignment;
use Filament\Support\Frontend\Frontend;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Js;
use Illuminate\Support\Str;

class ColorColumn extends Column implements HasEmbeddedView
{
    use CanBeCopied;
    use CanWrap;

    /**
     * The cell as data, built with the same steps and attribute helpers as `toEmbeddedHtml()`, so the React
     * component renders the same markup: one swatch per colour, with only the sanitised colour applied.
     *
     * @return array<string, mixed>
     */
    protected function getFrontendCellProps(): array
    {
        $state = $this->getState();

        if ($state instanceof Collection) {
            $state = $state->all();
        }

        $alignment = $this->getAlignment();

        $attributes = $this->getExtraAttributeBag()
            ->class([
                'fi-ta-color',
                'fi-inline' => $this->isInline(),
                ($alignment instanceof Alignment) ? "fi-align-{$alignment->value}" : (is_string($alignment) ? $alignment : ''),
            ]);

        if (blank($state)) {
            return [
                'isEmpty' => true,
                'attributes' => Frontend::attributes($attributes),
                'placeholder' => Frontend::text($this->getPlaceholder()),
                'emptyTooltip' => Frontend::text($this->getEmptyTooltip()),
            ];
        }

        $state = Arr::wrap($state);
        $relatedRecords = $this->getRelatedRecordsForState($state);

        $attributes = $attributes
            ->class([
                'fi-wrapped' => $this->canWrap(),
            ]);

        $items = [];

        foreach (array_values($state) as $stateItemIndex => $stateItem) {
            $relatedRecord = $relatedRecords[$stateItemIndex] ?? null;
            $isCopyable = $this->isCopyable($stateItem, $relatedRecord);
            $sanitizedColor = Str::sanitizeCssColor($stateItem);

            $items[] = [
                'attributes' => Frontend::attributes((new FilamentComponentAttributeBag)
                    ->class([
                        'fi-ta-color-item',
                        'fi-copyable' => $isCopyable,
                    ])
                    ->style([
                        'background-color: ' . e($sanitizedColor) => filled($sanitizedColor),
                    ])),
                'color' => $sanitizedColor,
                'tooltip' => Frontend::text($this->getTooltip($stateItem, $relatedRecord)),
                'copyable' => $isCopyable ? [
                    'state' => (string) Frontend::value($this->getCopyableState($stateItem, $relatedRecord) ?? $stateItem),
                    'message' => $this->getCopyMessage($stateItem, $relatedRecord),
                    'duration' => $this->getCopyMessageDuration($stateItem, $relatedRecord),
                    'label' => __('filament::components/copyable.label', ['label' => $sanitizedColor ?? $this->getName()]),
                    'failureMessage' => __('filament::components/copyable.messages.failed'),
                ] : null,
            ];
        }

        return [
            'isEmpty' => false,
            'attributes' => Frontend::attributes($attributes),
            'items' => $items,
        ];
    }

    public function toEmbeddedHtml(): string
    {
        $state = $this->getState();

        if ($state instanceof Collection) {
            $state = $state->all();
        }

        $alignment = $this->getAlignment();

        $attributes = $this->getExtraAttributeBag()
            ->class([
                'fi-ta-color',
                'fi-inline' => $this->isInline(),
                ($alignment instanceof Alignment) ? "fi-align-{$alignment->value}" : (is_string($alignment) ? $alignment : ''),
            ]);

        if (blank($state)) {
            $attributes = $attributes
                ->merge([
                    'x-tooltip' => filled($tooltip = $this->getEmptyTooltip())
                        ? '{
                            content: ' . Js::from($tooltip) . ',
                            theme: $store.theme,
                            allowHTML: ' . Js::from($tooltip instanceof Htmlable) . ',
                        }'
                        : null,
                ], escape: false);

            $placeholder = $this->getPlaceholder();

            ob_start(); ?>

            <div <?= $attributes->toHtml() ?>>
                <?php if (filled($placeholder)) { ?>
                    <p class="fi-ta-placeholder">
                        <?= e($placeholder) ?>
                    </p>
                <?php } ?>
            </div>

            <?php return ob_get_clean();
        }

        $state = Arr::wrap($state);
        $relatedRecords = $this->getRelatedRecordsForState($state);

        $attributes = $attributes
            ->class([
                'fi-wrapped' => $this->canWrap(),
            ]);

        ob_start(); ?>

        <div <?= $attributes->toHtml() ?>>
            <?php foreach ($state as $stateItemIndex => $stateItem) { ?>
                <?php
                    $relatedRecord = $relatedRecords[$stateItemIndex] ?? null;
                $isCopyable = $this->isCopyable($stateItem, $relatedRecord);
                $copyableStateJs = $isCopyable ? Js::from($this->getCopyableState($stateItem, $relatedRecord) ?? $stateItem) : null;
                $copyMessageJs = $isCopyable ? Js::from($this->getCopyMessage($stateItem, $relatedRecord)) : null;
                $copyMessageDurationJs = $isCopyable ? Js::from($this->getCopyMessageDuration($stateItem, $relatedRecord)) : null;
                $tooltip = $this->getTooltip($stateItem, $relatedRecord);

                $sanitizedColor = Str::sanitizeCssColor($stateItem);
                $copyLabelJs = Js::from(__('filament::components/copyable.label', [
                    'label' => $sanitizedColor ?? $this->getName(),
                ]));
                $copyFailureMessageJs = Js::from(__('filament::components/copyable.messages.failed'));
                ?>

                <div <?= (new FilamentComponentAttributeBag)
                    ->merge([
                        // The swatch conveys its value purely through `background-color`, so expose the color as a
                        // named `role="img"` for screen readers. Only the sanitized colour is used, so an invalid
                        // value is never announced. `filamentCopyable` supplies button semantics and a name
                        // only when the copyable swatch is not inside another interactive control.
                        'aria-label' => ($isCopyable || blank($sanitizedColor)) ? null : e($sanitizedColor),
                        'role' => ($isCopyable || blank($sanitizedColor)) ? null : 'img',
                        'x-data' => $isCopyable ? 'filamentCopyable' : null,
                        'x-bind' => $isCopyable ? 'bindings' : null,
                        'x-bind:aria-label' => $isCopyable ? "isStandalone ? {$copyLabelJs} : null" : null,
                        'x-on:click.prevent.stop' => $isCopyable
                            ? <<<JS
                            if (isStandalone) {
                                copy({$copyableStateJs}, {$copyMessageJs}, {$copyMessageDurationJs}, {$copyFailureMessageJs})
                            } else {
                                window.navigator.clipboard.writeText({$copyableStateJs})
                                \$tooltip({$copyMessageJs}, {
                                    theme: \$store.theme,
                                    timeout: {$copyMessageDurationJs},
                                })
                            }
                            JS
                            : null,
                        'x-tooltip' => filled($tooltip)
                            ? '{
                                content: ' . Js::from($tooltip) . ',
                                theme: $store.theme,
                                allowHTML: ' . Js::from($tooltip instanceof Htmlable) . ',
                            }'
                            : null,
                    ], escape: false)
                    ->class([
                        'fi-ta-color-item',
                        'fi-copyable' => $isCopyable,
                    ])
                    ->style([
                        'background-color: ' . e($sanitizedColor) => filled($sanitizedColor),
                    ])
                    ->toHtml() ?>></div>
            <?php } ?>
        </div>

        <?php return ob_get_clean();
    }
}
