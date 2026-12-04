<?php

use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\Exceptions\ViewNotAvailableException;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

afterEach(function (): void {
    ComponentRegistry::flush();
});

it('serialises a component by its view name, and built-in components by the name their embedded HTML is overridden with', function (): void {
    $this->get('/react/spike')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('filament-panels::pages.page')
            ->where('page.content.components.0.type', 'filament-schemas::components.form')
            ->etc());
});

it('throws in tests for a component view the React front end does not register', function (): void {
    $this->withoutExceptionHandling();

    expect(fn () => $this->get('/react/custom-views'))
        ->toThrow(ViewNotAvailableException::class, '[fixtures.custom-views-page]');

    ComponentRegistry::registerPages(['fixtures.custom-views-page']);

    expect(fn () => $this->get('/react/custom-views'))
        ->toThrow(ViewNotAvailableException::class, '[fixtures.rating]');
});

it('renders a page and a component with registered views, sending plain view data as props', function (): void {
    ComponentRegistry::registerPages(['fixtures.custom-views-page']);
    ComponentRegistry::registerComponents(['fixtures.rating']);

    $this->get('/react/custom-views')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('fixtures.custom-views-page')
            ->where('page.content.components.0.type', 'fixtures.rating')
            ->where('page.content.components.0.props.viewData', ['max' => 5, 'labels' => ['Poor', 'Great']])
            ->where('page.content.components.0.props.omittedViewData', ['object'])
            ->etc());
});

it('can turn the check for unknown views off', function (): void {
    ComponentRegistry::checkViews(false);

    $this->get('/react/custom-views')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('fixtures.custom-views-page')
            ->where('page.content.components.0.type', 'fixtures.rating')
            ->etc());
});
