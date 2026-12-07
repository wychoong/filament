<?php

use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

afterEach(function (): void {
    ComponentRegistry::flush();
});

it('calls an exposed method of a component in the page\'s content schema', function (): void {
    // Only the schemas a request touches are built, unlike Livewire, which remembers the names of the schemas it
    // built; the endpoint builds the schema the key names before looking the component up.
    $this->postJson('/react/component-methods', [
        '_component' => 'content.greeting',
        '_componentMethod' => 'greet',
        '_arguments' => ['name' => 'Dan'],
    ], [PageController::ENDPOINT_HEADER => 'component'])
        ->assertOk()
        ->assertJsonPath('result', 'Hello, Dan');
});

it('refuses a method of a component in the content schema that is not exposed', function (): void {
    $this->postJson('/react/component-methods', [
        '_component' => 'content.greeting',
        '_componentMethod' => 'secret',
    ], [PageController::ENDPOINT_HEADER => 'component'])
        ->assertForbidden();
});

it('answers 404 for a component the content schema does not have', function (): void {
    $this->postJson('/react/component-methods', [
        '_component' => 'content.missing',
        '_componentMethod' => 'greet',
    ], [PageController::ENDPOINT_HEADER => 'component'])
        ->assertNotFound();
});
