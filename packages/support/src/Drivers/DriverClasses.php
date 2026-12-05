<?php

namespace Filament\Support\Drivers;

/**
 * Checks a class against one of Filament's split components (such as `Filament\Pages\Page`), whose older
 * name is the Livewire driver's class: a class matches when it extends that component under either driver
 * (`Filament\Livewire\Pages\Page` or `Filament\Inertia\Pages\Page`). The older name is never loaded, so
 * this works whichever drivers are installed.
 */
class DriverClasses
{
    /**
     * @param  string  $component  the component's older name, such as `Filament\Resources\Pages\EditRecord`
     */
    public static function isSubclassOf(object | string $class, string $component): bool
    {
        $name = substr($component, strlen('Filament\\'));
        $driverClasses = array_filter(
            ["Filament\\Livewire\\{$name}", "Filament\\Inertia\\{$name}"],
            fn (string $driverClass): bool => class_exists($driverClass),
        );

        // A component that is not split by driver (such as `Filament\\Resources\\Resource`) is checked as it is.
        if (blank($driverClasses)) {
            return is_object($class) ? ($class instanceof $component) : is_subclass_of($class, $component);
        }

        foreach ($driverClasses as $driverClass) {
            if (is_object($class) ? ($class instanceof $driverClass) : is_subclass_of($class, $driverClass)) {
                return true;
            }

            if (is_string($class) && (ltrim($class, '\\') === $driverClass)) {
                return true;
            }
        }

        return false;
    }
}
