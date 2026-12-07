<?php

namespace Filament\Inertia\Http\Middleware;

use Filament\Facades\Filament;
use Filament\Inertia\Serializers\PanelSerializer;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'filament-inertia::app';

    /**
     * The asset version, prefixed with the panel's ID. The root view prints what belongs to the panel (its colour and
     * theme token variables, fonts, theme stylesheet, import map and component module map) and is not rendered again
     * on an Inertia visit, so a visit to another panel must be a full page load. Inertia answers a version mismatch
     * with exactly that (a `409` with `X-Inertia-Location`), so including the panel makes a visit that crosses panels
     * reload the page, while visits within a panel stay Inertia visits.
     */
    public function version(Request $request): ?string
    {
        $version = parent::version($request);
        $panelId = Filament::getCurrentPanel()?->getId();

        if (blank($panelId)) {
            return $version;
        }

        return filled($version) ? "{$panelId}:{$version}" : $panelId;
    }

    /**
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'filament' => fn (): array => app(PanelSerializer::class)->serialize($request),
        ];
    }
}
