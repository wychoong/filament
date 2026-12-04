<?php

namespace Filament\Enums;

enum FrontendFramework: string
{
    case Livewire = 'livewire';

    case React = 'react';

    case Vue = 'vue';

    case Svelte = 'svelte';

    /**
     * The name of the driver package that serves panels using this framework.
     */
    public function getDriver(): string
    {
        return match ($this) {
            self::Livewire => 'livewire',
            default => 'inertia',
        };
    }

    public function usesInertia(): bool
    {
        return $this->getDriver() === 'inertia';
    }
}
