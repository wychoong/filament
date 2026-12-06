<?php

namespace Filament\Tests\Fixtures\Inertia\Providers;

use Filament\Actions\Action;
use Filament\Forms\Components\TextInput;
use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\AuthenticateSession;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Notifications\Notification;
use Filament\Pages\Dashboard;
use Filament\Panel;
use Filament\PanelProvider;
use Filament\Tests\Fixtures\Inertia\Pages\ActionsPage;
use Filament\Tests\Fixtures\Inertia\Pages\ChoicesPage;
use Filament\Tests\Fixtures\Inertia\Pages\ColumnsPage;
use Filament\Tests\Fixtures\Inertia\Pages\CustomViewsPage;
use Filament\Tests\Fixtures\Inertia\Pages\EditableColumnsPage;
use Filament\Tests\Fixtures\Inertia\Pages\EditorsPage;
use Filament\Tests\Fixtures\Inertia\Pages\FieldsPage;
use Filament\Tests\Fixtures\Inertia\Pages\ItemsPage;
use Filament\Tests\Fixtures\Inertia\Pages\JsRendererPage;
use Filament\Tests\Fixtures\Inertia\Pages\LayoutColumnsPage;
use Filament\Tests\Fixtures\Inertia\Pages\LayoutPage;
use Filament\Tests\Fixtures\Inertia\Pages\ReactivityPage;
use Filament\Tests\Fixtures\Inertia\Pages\ReorderingPage;
use Filament\Tests\Fixtures\Inertia\Pages\SearchableColumnsPage;
use Filament\Tests\Fixtures\Inertia\Pages\SmallFieldsPage;
use Filament\Tests\Fixtures\Inertia\Pages\SpikePage;
use Filament\Tests\Fixtures\Inertia\Pages\TableSelectPage;
use Filament\Tests\Fixtures\Inertia\Pages\TabsPage;
use Filament\Tests\Fixtures\Inertia\Pages\UploadsPage;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\PostResource;
use Filament\Tests\Fixtures\Inertia\Resources\ReorderablePosts\ReorderablePostResource;
use Filament\Tests\Fixtures\Inertia\Resources\Reports\ReportResource;
use Filament\Tests\Fixtures\Inertia\Resources\Users\UserResource;
use Filament\Tests\Fixtures\Inertia\Widgets\LatestPosts;
use Filament\Tests\Fixtures\Inertia\Widgets\PostsChart;
use Filament\Tests\Fixtures\Inertia\Widgets\PostsStats;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\View\Middleware\ShareErrorsFromSession;

class ReactPanelProvider extends PanelProvider
{
    public function panel(Panel $panel): Panel
    {
        return $this->configureFixturePanel($panel->id('react')->path('react')->react());
    }

    /**
     * Everything but the panel's ID, path and front end, which the React and Vue fixture panels share.
     */
    protected function configureFixturePanel(Panel $panel): Panel
    {
        return $panel
            ->login()
            ->databaseNotifications()
            ->globalSearchKeyBindings(['mod+k'])
            ->userMenuItems([
                Action::make('leaveNote')
                    ->label('Leave a note')
                    ->schema([
                        TextInput::make('note')
                            ->required(),
                    ])
                    ->action(fn (array $data): Notification => Notification::make()
                        ->title("Noted {$data['note']}")
                        ->send()),
            ])
            ->resources([
                PostResource::class,
                UserResource::class,
                ReorderablePostResource::class,
                ReportResource::class,
            ])
            ->widgets([
                PostsStats::class,
                LatestPosts::class,
                PostsChart::class,
            ])
            ->pages([
                Dashboard::class,
                ActionsPage::class,
                ChoicesPage::class,
                ColumnsPage::class,
                EditorsPage::class,
                EditableColumnsPage::class,
                CustomViewsPage::class,
                FieldsPage::class,
                ItemsPage::class,
                JsRendererPage::class,
                LayoutColumnsPage::class,
                LayoutPage::class,
                ReactivityPage::class,
                ReorderingPage::class,
                SearchableColumnsPage::class,
                SmallFieldsPage::class,
                SpikePage::class,
                TabsPage::class,
                UploadsPage::class,
                TableSelectPage::class,
            ])
            ->middleware([
                EncryptCookies::class,
                AddQueuedCookiesToResponse::class,
                StartSession::class,
                AuthenticateSession::class,
                ShareErrorsFromSession::class,
                class_exists(PreventRequestForgery::class) ? PreventRequestForgery::class : VerifyCsrfToken::class,
                SubstituteBindings::class,
                DisableBladeIconComponents::class,
                DispatchServingFilamentEvent::class,
            ])
            ->authMiddleware([
                Authenticate::class,
            ]);
    }
}
