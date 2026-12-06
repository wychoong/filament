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

    /**
     * The framework's name as people write it, for messages such as "not available in the Vue front end".
     */
    public function getLabel(): string
    {
        return match ($this) {
            self::Livewire => 'Livewire',
            self::React => 'React',
            self::Vue => 'Vue',
            self::Svelte => 'Svelte',
        };
    }

    public function usesInertia(): bool
    {
        return $this->getDriver() === 'inertia';
    }
}
