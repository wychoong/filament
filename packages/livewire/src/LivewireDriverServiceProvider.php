<?php

namespace Filament\Livewire;

use Closure;
use Filament\Actions\Testing\TestsActions;
use Filament\FilamentManager;
use Filament\Forms\Components\TableSelect\Livewire\TableSelectLivewireComponent;
use Filament\Forms\Testing\TestsFormComponentActions;
use Filament\Forms\Testing\TestsForms;
use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\AuthenticateSession;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Http\Middleware\IdentifyPageConfiguration;
use Filament\Http\Middleware\IdentifyResourceConfiguration;
use Filament\Http\Middleware\IdentifyTenant;
use Filament\Http\Middleware\SetUpPanel;
use Filament\Infolists\Testing\TestsInfolistActions;
use Filament\Livewire\Drivers\LivewirePanelDriver;
use Filament\Livewire\Hosts\LivewireHostDriver;
use Filament\Livewire\Notifications\PublishesLivewireNotifications;
use Filament\Livewire\Partials\DataStoreOverride;
use Filament\Livewire\Partials\PartialsComponentHook;
use Filament\Notifications\Http\Middleware\PublishNotifications;
use Filament\Notifications\Livewire\DatabaseNotifications;
use Filament\Notifications\Livewire\Notifications;
use Filament\Notifications\Testing\TestsNotifications;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Schemas\Contracts\HasSchemas;
use Filament\Schemas\Testing\TestsSchemas;
use Filament\Support\Hosts\Hosts;
use Filament\Support\View\ComponentRendering;
use Filament\Tables\Testing\TestsActions as TestsTableActions;
use Filament\Tables\Testing\TestsBulkActions;
use Filament\Tables\Testing\TestsColumns;
use Filament\Tables\Testing\TestsFilters;
use Filament\Tables\Testing\TestsRecords;
use Filament\Tables\Testing\TestsSummaries;
use Filament\Widgets\Widget;
use Illuminate\Support\ServiceProvider;
use Livewire\Component;
use Livewire\Features\SupportCompiledWireKeys\SupportCompiledWireKeys;
use Livewire\Features\SupportTesting\Testable;
use Livewire\Livewire;
use Livewire\Mechanisms\DataStore;
use Livewire\Mechanisms\ExtendBlade\ExtendBlade;
use Livewire\Mechanisms\HandleRequests\HandleRequests;
use Livewire\Mechanisms\PersistentMiddleware\PersistentMiddleware;

use function Livewire\before;
use function Livewire\invade;
use function Livewire\on;

/**
 * The Livewire driver: everything Filament registers with Livewire (component hooks, request guards, components,
 * testing helpers, persistent middleware), which the core packages' service providers used to register when
 * Livewire was installed. Discovered from `filament/livewire`'s `composer.json`.
 */
class LivewireDriverServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        Hosts::registerDriver('livewire', new LivewireHostDriver);
        ComponentRendering::using(
            isMorphing: static fn (): bool => config('livewire.inject_morph_markers', true) && ExtendBlade::isRenderingLivewireComponent(),
            getLoop: static fn (): mixed => SupportCompiledWireKeys::$currentLoop,
            setLoop: static function (mixed $loop): void {
                SupportCompiledWireKeys::$currentLoop = $loop;
            },
        );
        Hosts::renderNestedComponentUsing(static fn (string $component, array $properties, ?string $key): string => Livewire::mount($component, $properties, $key));

        FilamentManager::registerFrontendDriverBinding('livewire', LivewirePanelDriver::class);

        $this->app->bind(
            'originalRequest',
            function () {
                // Use the matched route, not the `X-Livewire` header, so update requests always restore the page's route parameters from the snapshot.
                if (! app(HandleRequests::class)->isLivewireRoute()) {
                    return request();
                }

                $persistentMiddleware = app(PersistentMiddleware::class);

                /** @phpstan-ignore-next-line */
                $request = invade($persistentMiddleware)->makeFakeRequest();

                /** @phpstan-ignore-next-line */
                invade($persistentMiddleware)->getRouteFromRequest($request);

                return $request;
            },
        );

        $this->app->singleton(DataStore::class, DataStoreOverride::class);

        $this->app->scoped(ValidatePanelOrigin::class);

        $this->app->booting(static function (): void {
            app('livewire')->componentHook(app(ScopedModelPropertiesComponentHook::class));
        });

        PublishNotifications::publishUsing('livewire', new PublishesLivewireNotifications);
    }

    public function boot(): void
    {
        app('livewire')->componentHook(new PartialsComponentHook);

        before('call', app(MethodAccess::class));

        $this->bootSchemas();

        Livewire::component('table-select', TableSelectLivewireComponent::class);
        Livewire::component('database-notifications', DatabaseNotifications::class);
        Livewire::component('notifications', Notifications::class);

        foreach ([
            new TestsActions,
            new TestsForms,
            new TestsFormComponentActions,
            new TestsInfolistActions,
            new TestsNotifications,
            new TestsSchemas,
            new TestsTableActions,
            new TestsBulkActions,
            new TestsColumns,
            new TestsFilters,
            new TestsRecords,
            new TestsSummaries,
        ] as $mixin) {
            Testable::mixin($mixin);
        }

        Livewire::listen('hydrate', static function (Component $component, array $memo): void {
            // Livewire skips lifecycle hooks for lazy components that have not mounted yet.
            if ((($component instanceof Widget) || ($component instanceof RelationManager)) && (($memo['lazyLoaded'] ?? null) === false)) {
                $component->bootCanAuthorizeAccess();
            }
        });

        ValidatePanelOrigin::register();

        Livewire::addPersistentMiddleware([
            Authenticate::class,
            AuthenticateSession::class,
            \Illuminate\Session\Middleware\AuthenticateSession::class,
            DisableBladeIconComponents::class,
            DispatchServingFilamentEvent::class,
            IdentifyPageConfiguration::class,
            IdentifyResourceConfiguration::class,
            IdentifyTenant::class,
            SetUpPanel::class,
        ]);
    }

    /**
     * Request guards for schemas: Livewire's own validation methods and file upload methods are not callable on a
     * schema host unless a schema component allows it.
     */
    protected function bootSchemas(): void
    {
        on('call', function (object $component, string $method): void {
            if (! in_array($method, ['validate', 'validateOnly'], strict: true)) {
                return;
            }

            if (! ($component instanceof HasSchemas)) {
                return;
            }

            abort(403);
        });

        on('call', function (object $component, string $method, array $params): void {
            if (! in_array($method, ['_startUpload', '_finishUpload', '_uploadErrored', '_removeUpload'], strict: true)) {
                return;
            }

            if (! (
                method_exists($component, 'shouldRestrictFileUploadsToSchemaComponents') &&
                method_exists($component, 'isFileUploadForSchemaComponent') &&
                $component->shouldRestrictFileUploadsToSchemaComponents()
            )) {
                return;
            }

            abort_unless($component->isFileUploadForSchemaComponent($params[0] ?? ''), 403);
        });

        on('call', function (object $component, string $method, array $params): ?Closure {
            if (($method !== '_uploadErrored') || ! method_exists($component, 'handleFileUploadValidationError')) {
                return null;
            }

            return static fn () => $component->handleFileUploadValidationError($params['name'] ?? $params[0]);
        });
    }
}
