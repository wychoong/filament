<?php

use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

it('sends a JS field and a JS component with their renderers and configuration', function (): void {
    $this->get('/react/js-renderer')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.content.components.0.schemas.default.components.0.schemas.default.components.0', fn ($field): bool => ($field['type'] === 'Filament\\Forms\\Components\\JsField')
                && ($field['statePath'] === 'data.colour')
                && str_contains($field['props']['renderer']['code'], 'props.onChange(input.value)')
                && $field['props']['isLive']
                && $field['props']['isRequired']
                && ($field['props']['rendererConfiguration'] === []))
            ->where('page.content.components.0.schemas.default.components.0.schemas.default.components.1', fn ($component): bool => ($component['type'] === 'Filament\\Schemas\\Components\\JsComponent')
                && str_starts_with($component['props']['renderer']['url'], 'data:text/javascript,')
                && ($component['props']['rendererConfiguration'] === ['colour' => 'red'])
                && ($component['schemas'] === []))
            ->where('page.state.data', ['colour' => 'red'])
            ->etc());
});

it('reevaluates the renderer configuration when the live JS field changes', function (): void {
    $this->post('/react/js-renderer', [
        '_state' => ['data' => ['colour' => 'blue']],
        '_updated' => 'data.colour',
        '_old' => 'red',
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.content.components.0.schemas.default.components.0.schemas.default.components.1.props.rendererConfiguration', ['colour' => 'blue'])
            ->etc());
});

it('draws the JS field and component, updates the preview live and saves in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $page = visit("/{$panel}/js-renderer");

    $page
        ->assertSee('Preview: red')
        ->assertValue('[data-colour-input]', 'red')
        ->clear('[data-colour-input]')
        ->type('[data-colour-input]', 'green')
        ->assertSee('Preview: green')
        ->click('Save')
        ->assertSee('Saved green')
        ->clear('[data-colour-input]')
        ->click('Save')
        ->assertSee('The colour field is required.')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);

it('shows a placeholder for a view the React front end cannot render', function (): void {
    Artisan::call('filament:assets');

    ComponentRegistry::checkViews(false);
    ComponentRegistry::registerPages(['fixtures.custom-views-page']);

    visit('/react/custom-views')
        ->assertSee('Custom views')
        ->assertSee('[fixtures.custom-views-page] is not available in the React front end.')
        ->assertVisible('.fi-inertia-missing-component[data-missing-component="fixtures.custom-views-page"]');
});
