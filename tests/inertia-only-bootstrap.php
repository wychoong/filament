<?php

/**
 * Bootstraps the Inertia-only test process (`phpunit.inertia-only.xml`).
 *
 * Livewire is installed in the monorepo, so this process stops the Composer autoloader from loading
 * any `Livewire\` class, as if Livewire were not installed. Every blocked class is recorded, so a test can assert that an Inertia request never asked for one.
 */

use Composer\Autoload\ClassLoader;

/** @var ClassLoader $classLoader */
$classLoader = require __DIR__ . '/../vendor/autoload.php';

$GLOBALS['filamentBlockedLivewireClasses'] = [];

foreach (spl_autoload_functions() as $autoloader) {
    if (is_array($autoloader) && ($autoloader[0] instanceof ClassLoader)) {
        spl_autoload_unregister($autoloader);
    }
}

spl_autoload_register(static function (string $class) use ($classLoader): void {
    if (str_starts_with($class, 'Livewire\\') || ($class === 'Livewire')) {
        $GLOBALS['filamentBlockedLivewireClasses'][] = $class;

        return;
    }

    // `filament/livewire` is not installed either: its classes (`Filament\Livewire\Pages\Page`…) cannot load.
    if (str_contains((string) $classLoader->findFile($class), '/packages/livewire/')) {
        return;
    }

    $classLoader->loadClass($class);
}, prepend: true);

require __DIR__ . '/bootstrap.php';
