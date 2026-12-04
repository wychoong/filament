<?php

namespace Filament\Pages;

use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Enums\Width;

abstract class SimplePage extends BasePage
{
    use Concerns\HasMaxWidth;
    use Concerns\HasTopbar;

    protected string $view = 'filament-panels::pages.simple';

    protected static string $layout = 'filament-panels::components.layout.simple';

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
