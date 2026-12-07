<?php

namespace Filament\Tests\InertiaOnly;

use BladeUI\Heroicons\BladeHeroiconsServiceProvider;
use BladeUI\Icons\BladeIconsServiceProvider;
use Filament\Actions\ActionsServiceProvider;
use Filament\FilamentServiceProvider;
use Filament\Forms\FormsServiceProvider;
use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\InertiaServiceProvider;
use Filament\Notifications\NotificationsServiceProvider;
use Filament\Schemas\SchemasServiceProvider;
use Filament\Support\SupportServiceProvider;
use Filament\Tables\TablesServiceProvider;
use Filament\Tests\Fixtures\Inertia\Providers\ReactPanelProvider;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\SendsInertiaVersion;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\ServiceProvider as InertiaLaravelServiceProvider;
use Orchestra\Testbench\Concerns\WithWorkbench;
use Orchestra\Testbench\TestCase as BaseTestCase;

/**
 * Boots Filament as an application with only `filament/inertia` installed would: no Livewire service
 * provider, and (through `tests/inertia-only-bootstrap.php`) no `Livewire\` class can be loaded.
 */
abstract class InertiaOnlyTestCase extends BaseTestCase
{
    use RefreshDatabase;
    use SendsInertiaVersion;
    use WithWorkbench;

    protected function setUp(): void
    {
        parent::setUp();

        // Only attempts made after the application has booted are reported by the tests.
        $GLOBALS['filamentBlockedLivewireClasses'] = [];
    }

    protected function getPackageProviders($app): array
    {
        return [
            ActionsServiceProvider::class,
            BladeHeroiconsServiceProvider::class,
            BladeIconsServiceProvider::class,
            FilamentServiceProvider::class,
            FormsServiceProvider::class,
            InertiaLaravelServiceProvider::class,
            InertiaServiceProvider::class,
            NotificationsServiceProvider::class,
            SchemasServiceProvider::class,
            SupportServiceProvider::class,
            TablesServiceProvider::class,
            ReactPanelProvider::class,
        ];
    }

    protected function defineEnvironment($app): void
    {

        // The monorepo's test environment is not `testing`, so the check is turned on here.
        ComponentRegistry::checkViews();
        $app['config']->set('auth.providers.users.model', User::class);
        $app['config']->set('database.default', 'testing');
        $app['config']->set('inertia.testing.ensure_pages_exist', false);
        $app['config']->set('inertia.ssr.enabled', false);

        // Views compiled in a process with Livewire contain calls to Livewire's Blade extensions.
        $compiledViewPath = $app['config']->get('view.compiled') . '/inertia-only';

        if (! is_dir($compiledViewPath)) {
            mkdir($compiledViewPath, recursive: true);
        }

        $app['config']->set('view.compiled', $compiledViewPath);
    }

    /**
     * @return array<string>
     */
    protected function getBlockedLivewireClasses(): array
    {
        return array_values(array_unique($GLOBALS['filamentBlockedLivewireClasses'] ?? []));
    }

    /**
     * @return array<string>
     */
    protected function getLoadedLivewireClasses(): array
    {
        return array_values(array_filter(
            [...get_declared_classes(), ...get_declared_traits(), ...get_declared_interfaces()],
            fn (string $class): bool => str_starts_with($class, 'Livewire\\'),
        ));
    }
}
