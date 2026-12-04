<?php

use Filament\Inertia\Hosts\PlainHost;
use Filament\Inertia\Http\Controllers\PageController;
use Filament\Support\Hosts\Host;
use Filament\Tests\Fixtures\Inertia\Pages\SpikePage;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\InertiaOnly\InertiaOnlyTestCase;
use Inertia\Testing\AssertableInertia;

uses(InertiaOnlyTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

it('runs without Livewire', function (): void {
    expect(class_exists('Livewire\\Component'))->toBeFalse()
        ->and(get_parent_class(Host::class))->toBeFalse()
        ->and(is_subclass_of(SpikePage::class, PlainHost::class))->toBeTrue();
});

it('renders a page without loading a `Livewire\` class', function (): void {
    $this->get('/react/spike')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('filament/page')
            ->where('page.state.data.name', 'Dan')
            ->etc());

    expect($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});

it('submits a form without loading a `Livewire\` class', function (): void {
    $this->post('/react/spike', [
        '_method_name' => 'save',
        '_state' => ['data' => ['name' => 'Taylor']],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.state.data.name', 'Taylor')
            ->where('filament.notifications.0.title.html', 'Saved Taylor')
            ->etc());

    $this->post('/react/spike', [
        '_method_name' => 'save',
        '_state' => ['data' => ['name' => '']],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => collect($errors)->all() === ['data.name' => 'The name field is required.'])
            ->etc());

    expect($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});
