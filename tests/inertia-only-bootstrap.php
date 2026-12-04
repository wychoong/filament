<?php

/**
 * Bootstraps the Inertia-only test process (`phpunit.inertia-only.xml`).
 *
 * Livewire is installed in the monorepo, so this process forces the plain host base and stops the
 * Composer autoloader from loading any `Livewire\` class, as if Livewire were not installed. Every
 * blocked class is recorded, so a test can assert that an Inertia request never asked for one.
 */

use Composer\Autoload\ClassLoader;

$_SERVER['FILAMENT_HOST_BASE'] = $_ENV['FILAMENT_HOST_BASE'] = 'plain';
putenv('FILAMENT_HOST_BASE=plain');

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

    $classLoader->loadClass($class);
}, prepend: true);

require __DIR__ . '/bootstrap.php';
