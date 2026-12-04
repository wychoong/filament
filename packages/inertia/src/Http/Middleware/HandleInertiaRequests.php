<?php

namespace Filament\Inertia\Http\Middleware;

use Filament\Inertia\Serializers\PanelSerializer;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'filament-inertia::app';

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
