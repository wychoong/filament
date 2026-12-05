<?php

namespace Filament\Inertia;

use Filament\FilamentManager;
use Filament\Inertia\Embedded\RelationManagers;
use Filament\Inertia\Embedded\Widgets;
use Filament\Inertia\Hosts\HostLifecycle;
use Filament\Inertia\Hosts\InertiaHostDriver;
use Filament\Schemas\Components\Livewire;
use Filament\Support\Assets\Js;
use Filament\Support\Facades\FilamentAsset;
use Filament\Support\Hosts\Hosts;
use Spatie\LaravelPackageTools\Package;
use Spatie\LaravelPackageTools\PackageServiceProvider;

class InertiaServiceProvider extends PackageServiceProvider
{
    public function configurePackage(Package $package): void
    {
        $package
            ->name('filament-inertia')
            ->hasViews();
    }

    public function packageRegistered(): void
    {
        $this->app->scoped(HostLifecycle::class);

        FilamentManager::registerFrontendDriverBinding('inertia', InertiaPanelDriver::class);

        Hosts::registerDriver('inertia', new InertiaHostDriver);
    }

    public function packageBooted(): void
    {
        Livewire::serializeEmbeddedComponentUsing(fn (Livewire $component): array => app(RelationManagers::class)->serialize($component) ?: app(Widgets::class)->serialize($component));

        FilamentAsset::register([
            Js::make('react', __DIR__ . '/../dist/react/app.js')
                ->module()
                ->loadedOnRequest(),
            ...$this->getReactChunkAssets(),
        ], 'filament/inertia');
    }

    /**
     * The chunks the React bundle imports on demand (`import()` of FilePond, the editors, Chart.js…), published by
     * `php artisan filament:assets` into `chunks/` beside the entry, where the entry's relative imports find them.
     * Their names carry a content hash, so a new build never reuses a cached chunk.
     *
     * @return array<Js>
     */
    protected function getReactChunkAssets(): array
    {
        $chunks = glob(__DIR__ . '/../dist/react/chunks/*.js') ?: [];

        return array_map(
            fn (string $path): Js => Js::make('chunks/' . basename($path, '.js'), $path)
                ->module()
                ->loadedOnRequest(),
            $chunks,
        );
    }
}
