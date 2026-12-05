<?php

namespace Filament\Support\Drivers;

use LogicException;

/**
 * Filament's Livewire components (pages, and later widgets and relation managers) live in
 * `filament/livewire` as `Filament\Livewire\…` classes. Their old names (`Filament\Pages\Page`,
 * `Filament\Resources\Pages\EditRecord`…) stay valid for existing applications: each old file aliases
 * itself to its Livewire class with `alias()`, so `class EditUser extends EditRecord` keeps working
 * unchanged. Without `filament/livewire` the old name throws an exception naming the package, since the
 * class is a Livewire component.
 */
class LivewireAliases
{
    /**
     * @param  class-string  $alias  an old name, such as `Filament\Pages\Page`
     */
    public static function alias(string $alias): void
    {
        $class = static::getLivewireClass($alias);

        if (! class_exists($class)) {
            $inertiaClass = 'Filament\\Inertia\\' . substr($alias, strlen('Filament\\'));

            throw new LogicException("[{$alias}] is a Livewire component, provided by `filament/livewire`, which is not installed. Run `composer require filament/livewire`, or extend [{$inertiaClass}] to serve the page with the Inertia driver.");
        }

        class_alias($class, $alias);

        // Type declarations do not autoload, so a `Filament\\Resources\\Pages\\Page $page` parameter only accepts an
        // edit page once that older name is defined too: the older names of the parents are defined with it.
        foreach (class_parents($class) as $parent) {
            if (str_starts_with($parent, 'Filament\\Livewire\\')) {
                class_exists('Filament\\' . substr($parent, strlen('Filament\\Livewire\\')));
            }
        }
    }

    public static function getLivewireClass(string $alias): string
    {
        return 'Filament\\Livewire\\' . substr($alias, strlen('Filament\\'));
    }
}
