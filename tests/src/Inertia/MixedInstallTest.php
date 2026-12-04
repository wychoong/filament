<?php

use Filament\Facades\Filament;
use Filament\Inertia\Http\Controllers\PageController;
use Filament\Inertia\InertiaPanelDriver;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Route;

use function Livewire\on;

uses(InertiaTestCase::class);

it('serves a `react()` panel with the Inertia driver and other panels with Livewire', function (): void {
    expect(Filament::getPanel('react')->getFrontendDriver())->toBeInstanceOf(InertiaPanelDriver::class)
        ->and(Filament::getPanel('admin')->usesInertia())->toBeFalse();
});

it('registers no Livewire route action or middleware for a `react()` panel', function (): void {
    $route = Route::getRoutes()->getByName('filament.react.pages.spike');

    expect($route->getActionName())->toBe(PageController::class)
        ->and(collect(Route::gatherRouteMiddleware($route))->filter(fn ($middleware): bool => is_string($middleware) && str_starts_with($middleware, 'Livewire\\'))->all())->toBe([]);
});

it('registers no Livewire component for the pages of a `react()` panel', function (): void {
    $livewireComponents = (fn (): array => $this->livewireComponents)->call(Filament::getPanel('react'));

    expect($livewireComponents)->toBe([]);
});

it('calls no Livewire lifecycle hook or asset during a request to a `react()` panel', function (): void {
    $this->actingAs(User::factory()->create());

    $livewireEvents = [];

    foreach (['mount', 'hydrate', 'call', 'render', 'dehydrate', 'request', 'response'] as $event) {
        on($event, function () use ($event, &$livewireEvents): void {
            $livewireEvents[] = $event;
        });
    }

    $html = $this->get('/react/spike')->assertOk()->getContent();

    $this->post('/react/spike', [
        '_method_name' => 'save',
        '_state' => ['data' => ['name' => 'Taylor']],
    ], [PageController::ENDPOINT_HEADER => 'submit'])->assertOk();

    expect($livewireEvents)->toBe([])
        ->and($html)->not->toContain('livewire')
        ->and($html)->not->toContain('wire:');
});
