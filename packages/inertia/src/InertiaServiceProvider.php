<?php

namespace Filament\Inertia;

use Filament\Enums\FrontendFramework;
use Filament\FilamentManager;
use Filament\Forms\Components\Field;
use Filament\Forms\Components\TableSelect\TableSelectTables;
use Filament\Inertia\Commands\MakeComponentCommand;
use Filament\Inertia\Embedded\RelationManagers;
use Filament\Inertia\Embedded\TableSelects;
use Filament\Inertia\Embedded\Widgets;
use Filament\Inertia\Hosts\HostLifecycle;
use Filament\Inertia\Hosts\InertiaHostDriver;
use Filament\Inertia\Http\Controllers\PageController;
use Filament\Schemas\Components\Livewire;
use Filament\Support\Assets\Js;
use Filament\Support\Facades\FilamentAsset;
use Filament\Support\Hosts\Hosts;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Http\Middleware\ConvertEmptyStringsToNull;
use Illuminate\Foundation\Http\Middleware\TrimStrings;
use Illuminate\Http\Request;
use Spatie\LaravelPackageTools\Package;
use Spatie\LaravelPackageTools\PackageServiceProvider;

class InertiaServiceProvider extends PackageServiceProvider
{
    public function configurePackage(Package $package): void
    {
        $package
            ->name('filament-inertia')
            ->hasCommands([
                MakeComponentCommand::class,
            ])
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
        // Form state posted to a page's endpoints is the browser's form state, as a Livewire update's is: like Livewire,
        // leave its strings as they were typed (a rich editor's text nodes keep their spaces, an empty string stays one).
        $isPageEndpointRequest = fn (Request $request): bool => $request->headers->has(PageController::ENDPOINT_HEADER) && (! $request->isMethod('GET'));
        TrimStrings::skipWhen($isPageEndpointRequest);
        ConvertEmptyStringsToNull::skipWhen($isPageEndpointRequest);

        Livewire::serializeEmbeddedComponentUsing(fn (Livewire $component): array => app(RelationManagers::class)->serialize($component) ?: app(Widgets::class)->serialize($component));

        TableSelectTables::serializeUsing(fn (Field $field, array $properties, array $tableState): ?array => app(TableSelects::class)->serialize($field, $properties, $tableState));
        TableSelectTables::queryUsing(fn (Field $field, array $properties): ?Builder => app(TableSelects::class)->query($field, $properties));

        FilamentAsset::register(
            collect(FrontendBundle::FRAMEWORKS)
                ->flatMap(fn (FrontendFramework $framework): array => $this->getBundleAssets($framework))
                ->all(),
            'filament/inertia',
        );
    }

    /**
     * A front end's entry module, loaded by the root view of a panel that uses it, and its chunks.
     *
     * @return array<Js>
     */
    protected function getBundleAssets(FrontendFramework $framework): array
    {
        $entry = FrontendBundle::getDistPath($framework) . '/app.js';

        if (($framework !== FrontendFramework::React) && (! file_exists($entry))) {
            return [];
        }

        return [
            Js::make(FrontendBundle::getEntryAssetId($framework), $entry)
                ->module()
                ->loadedOnRequest(),
            ...$this->getSharedModuleAssets($framework),
            ...$this->getChunkAssets($framework),
        ];
    }

    /**
     * The shared entries the root view's import map points an application's own components at (`react`,
     * `@filament/react`…), published beside the entry (`shared/react.js`, `vue/shared/vue.js`), so their relative
     * imports of `../chunks/` reach the same chunks as the entry's.
     *
     * @return array<Js>
     */
    protected function getSharedModuleAssets(FrontendFramework $framework): array
    {
        $directory = FrontendBundle::getDistPath($framework) . '/shared';

        return collect(FrontendBundle::getSharedModules($framework))
            ->filter(fn (string $id): bool => file_exists($directory . '/' . basename($id) . '.js'))
            ->map(fn (string $id): Js => Js::make($id, $directory . '/' . basename($id) . '.js')
                ->module()
                ->loadedOnRequest())
            ->values()
            ->all();
    }

    /**
     * The chunks a bundle imports on demand (`import()` of FilePond, the editors, Chart.js…) and the code its modules
     * share, published by `php artisan filament:assets` into `chunks/` beside the entry, where the entry's relative
     * imports find them. Their names carry a content hash, so a new build never reuses a cached chunk.
     *
     * @return array<Js>
     */
    protected function getChunkAssets(FrontendFramework $framework): array
    {
        $chunks = glob(FrontendBundle::getDistPath($framework) . '/chunks/*.js') ?: [];
        $prefix = FrontendBundle::getChunkAssetIdPrefix($framework);

        return array_map(
            fn (string $path): Js => Js::make($prefix . basename($path, '.js'), $path)
                ->module()
                ->loadedOnRequest(),
            $chunks,
        );
    }
}
