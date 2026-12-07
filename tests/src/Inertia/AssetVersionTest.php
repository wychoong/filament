<?php

use Filament\Facades\Filament;
use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\Http\Middleware\HandleInertiaRequests;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Http\Request;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

afterEach(function (): void {
    ComponentRegistry::flush();
});

it('includes the panel ID in the asset version', function (string $panel): void {
    $this->get("/{$panel}/spike", ['X-Inertia' => 'true'])
        ->assertOk()
        ->assertJsonPath('version', $panel);
})->with(['react', 'vue']);

it('prefixes the application\'s asset version with the panel ID', function (): void {
    config(['app.asset_url' => 'https://cdn.example.com']);

    Filament::setCurrentPanel('react');

    expect(app(HandleInertiaRequests::class)->version(Request::create('/react/spike')))
        ->toBe('react:' . hash('xxh128', 'https://cdn.example.com'));
});

it('keeps a visit within a panel an Inertia visit', function (): void {
    $this->get('/react/spike', ['X-Inertia' => 'true', 'X-Inertia-Version' => 'react'])
        ->assertOk()
        ->assertHeader('X-Inertia', 'true');
});

it('answers an Inertia visit from another panel with a full page load', function (string $from, string $to): void {
    $this->get("/{$to}/spike", ['X-Inertia' => 'true', 'X-Inertia-Version' => $from])
        ->assertStatus(409)
        ->assertHeader('X-Inertia-Location', url("/{$to}/spike"));
})->with([
    'react to vue' => ['react', 'vue'],
    'vue to react' => ['vue', 'react'],
]);
