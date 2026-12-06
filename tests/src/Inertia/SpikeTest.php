<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

it('renders a page of a `react()` panel as an Inertia page', function (): void {
    $this->get('/react/spike')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('filament-panels::pages.page')
            ->where('page.heading', 'Spike')
            ->where('page.state.data.name', 'Dan')
            ->where('page.content.components.0.type', 'filament-schemas::components.form')
            ->where('page.content.components.0.schemas.default.components.0.type', 'Filament\Schemas\Components\EmbeddedSchema')
            ->where('page.content.components.0.schemas.default.components.0.schemas.default.components.0.type', 'filament-schemas::components.section')
            ->etc());
});

it('calls the form\'s submit handler and renders the page with the state it left', function (): void {
    $this->post('/react/spike', [
        '_method_name' => 'save',
        '_state' => ['data' => ['name' => 'Taylor', 'bio' => null, 'role' => 'editor', 'is_public' => true]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('filament-panels::pages.page')
            ->where('page.state.data.name', 'Taylor')
            ->where('filament.notifications.0.title.html', 'Saved Taylor')
            ->etc());
});

it('renders validation errors keyed by state path, keeping the submitted state', function (): void {
    $this->post('/react/spike', [
        '_method_name' => 'save',
        '_state' => ['data' => ['name' => '', 'bio' => 'Hello']],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => collect($errors)->all() === ['data.name' => 'The name field is required.'])
            ->where('page.state.data.bio', 'Hello')
            ->where('filament.notifications', [])
            ->etc());
});

it('does not fill properties that are not schema state', function (): void {
    $this->post('/react/spike', [
        '_method_name' => 'save',
        '_state' => ['data' => ['name' => 'Taylor'], 'heading' => 'Hacked'],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.heading', 'Spike')
            ->etc());
});

it('refuses to call a method that is not a form\'s submit handler', function (): void {
    $this->post('/react/spike', [
        '_method_name' => 'mount',
        '_state' => [],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertForbidden();
});

it('refuses an unknown endpoint', function (): void {
    $this->post('/react/spike', [], [PageController::ENDPOINT_HEADER => 'unknown'])
        ->assertStatus(400);
});

it('can fill and submit the form in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    visit("/{$panel}/spike")
        ->assertSee('Spike')
        ->assertSee('Profile')
        ->assertValue('[id="form.name"]', 'Dan')
        ->click('[id="form.is_public"]')
        ->assertAttribute('[id="form.is_public"]', 'aria-checked', 'true')
        ->type('[id="form.name"]', 'Taylor')
        ->keys('[id="form.name"]', 'Enter')
        ->assertSee('Saved Taylor')
        ->assertValue('[id="form.name"]', 'Taylor')
        ->assertAttribute('[id="form.is_public"]', 'aria-checked', 'true')
        ->clear('[id="form.name"]')
        ->keys('[id="form.name"]', 'Enter')
        ->assertSee('The name field is required.')
        ->assertNoJavaScriptErrors()
        ->screenshot(filename: "inertia-{$panel}-spike");
})->with(['react', 'vue']);
