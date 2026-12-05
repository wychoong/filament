<?php

namespace Filament\Tests\Fixtures\Inertia\Providers;

use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\AuthenticateSession;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Panel;
use Filament\PanelProvider;
use Filament\Tests\Fixtures\Inertia\Pages\ActionsPage;
use Filament\Tests\Fixtures\Inertia\Pages\ColumnsPage;
use Filament\Tests\Fixtures\Inertia\Pages\CustomViewsPage;
use Filament\Tests\Fixtures\Inertia\Pages\JsRendererPage;
use Filament\Tests\Fixtures\Inertia\Pages\ReactivityPage;
use Filament\Tests\Fixtures\Inertia\Pages\SpikePage;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\PostResource;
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
        return $panel
            ->id('react')
            ->path('react')
            ->react()
            ->login()
            ->resources([
                PostResource::class,
            ])
            ->pages([
                ActionsPage::class,
                ColumnsPage::class,
                CustomViewsPage::class,
                JsRendererPage::class,
                ReactivityPage::class,
                SpikePage::class,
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
