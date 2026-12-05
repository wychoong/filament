<?php

namespace Filament\Pages\Concerns;

use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Enums\Width;

trait RendersSimplePage
{
    use HasMaxWidth;
    use HasTopbar;

    protected function getLayoutData(): array
    {
        return [
            'hasTopbar' => $this->hasTopbar(),
            'maxContentWidth' => $maxContentWidth = $this->getMaxWidth() ?? $this->getMaxContentWidth(),
            'maxWidth' => $maxContentWidth,
        ];
    }

    #[Unexposed]
    public function hasLogo(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function toFrontendArray(): array
    {
        $maxWidth = $this->getMaxWidth() ?? $this->getMaxContentWidth() ?? filament()->getSimplePageMaxContentWidth() ?? Width::Large;

        if (is_string($maxWidth)) {
            $maxWidth = Width::tryFrom($maxWidth) ?? $maxWidth;
        }

        return [
            ...parent::toFrontendArray(),
            'hasLogo' => $this->hasLogo(),
            'maxWidthClass' => ($maxWidth instanceof Width) ? "fi-width-{$maxWidth->value}" : $maxWidth,
        ];
    }
}
