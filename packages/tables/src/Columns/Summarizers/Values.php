<?php

namespace Filament\Tables\Columns\Summarizers;

use Closure;
use Illuminate\Database\Query\Builder;

class Values extends Summarizer
{
    protected bool | Closure $isBulleted = true;

    /**
     * @return array<int, mixed>
     */
    public function summarize(Builder $query, string $attribute): array
    {
        return $query->clone()->distinct()->pluck($attribute)->all();
    }

    public function bulleted(bool | Closure $condition = true): static
    {
        $this->isBulleted = $condition;

        return $this;
    }

    public function isBulleted(): bool
    {
        return (bool) $this->evaluate($this->isBulleted);
    }

    /**
     * @return array<string, mixed>
     */
    public function toFrontendArray(): array
    {
        if ($this->hasView()) {
            return parent::toFrontendArray();
        }

        return [
            'type' => 'values',
            ...$this->getFrontendBaseProps('fi-ta-values-summary'),
            'items' => array_values(array_map(fn (mixed $stateItem): string => (string) $this->formatState($stateItem), $this->getState() ?: [])),
            'isBulleted' => $this->isBulleted(),
        ];
    }

    public function toEmbeddedHtml(): string
    {
        $attributes = $this->getExtraAttributeBag()
            ->class(['fi-ta-values-summary']);

        ob_start(); ?>

        <div <?= $attributes->toHtml() ?>>
            <?php if (filled($label = $this->getLabel())) { ?>
                <span class="fi-ta-values-summary-label<?= $this->isLabelHidden() ? ' fi-sr-only' : '' ?>">
                    <?= e($label) ?>
                </span>
            <?php } ?>

            <?php if ($state = $this->getState()) { ?>
                <ul <?= $this->isBulleted() ? 'class="fi-bulleted"' : '' ?>>
                    <?php foreach ($state as $stateItem) { ?>
                        <li>
                            <?= e($this->formatState($stateItem)) ?>
                        </li>
                    <?php } ?>
                </ul>
            <?php } ?>
        </div>

        <?php return ob_get_clean();
    }
}
