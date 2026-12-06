<?php

use Filament\Enums\FrontendFramework;
use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\Exceptions\ViewNotAvailableException;
use Filament\Inertia\FrontendBundle;
use Filament\Support\Facades\FilamentAsset;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

afterEach(function (): void {
    ComponentRegistry::flush();
});

it('loads the Vue bundle in the root view of a `vue()` panel, and the React bundle in a `react()` panel', function (): void {
    // Only the bundle is checked here, not which views it renders.
    ComponentRegistry::checkViews(false);

    $vue = $this->get('/vue/login')->assertOk()->getContent();

    expect($vue)
        ->toContain('js/filament/inertia/vue/app.js')
        ->not->toContain('js/filament/inertia/react.js');

    $react = $this->get('/react/login')->assertOk()->getContent();

    expect($react)
        ->toContain('js/filament/inertia/react.js')
        ->not->toContain('js/filament/inertia/vue/app.js');
});

it('sends a `vue()` panel the same page as a `react()` panel', function (): void {
    ComponentRegistry::checkViews(false);
    $this->actingAs(User::factory()->create());

    $props = fn (string $url): array => $this->get($url)
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page->component('filament-panels::pages.page'))
        ->viewData('page')['props']['page'];

    $normalise = fn (array $page): array => json_decode(json_encode($page), associative: true);

    $react = $normalise($props('/react/spike'));
    $vue = $normalise($props('/vue/spike'));

    expect($vue['content'])->toBe($react['content'])
        ->and($vue['heading'])->toBe($react['heading'])
        ->and($vue['state'])->toBe($react['state']);
});

it('registers each bundle and its chunks as assets of `filament/inertia`', function (): void {
    expect(FrontendBundle::getEntryAssetId(FrontendFramework::React))->toBe('react')
        ->and(FrontendBundle::getEntryAssetId(FrontendFramework::Vue))->toBe('vue/app');

    $ids = collect(FilamentAsset::getScripts(['filament/inertia']))->map->getId();

    expect($ids)->toContain('react', 'vue/app');

    foreach (glob(FrontendBundle::getDistPath(FrontendFramework::Vue) . '/chunks/*.js') as $chunk) {
        expect($ids)->toContain('vue/chunks/' . basename($chunk, '.js'));
    }
});

it('checks views against the manifest of the panel\'s front end, and names it', function (): void {
    $this->actingAs(User::factory()->create());
    $this->withoutExceptionHandling();

    $manifest = json_decode(file_get_contents(FrontendBundle::getDistPath(FrontendFramework::Vue) . '/components.json'), associative: true);

    expect($manifest['pages'])->toContain('filament-panels::pages.page', 'filament-panels::pages.simple');

    // The page's content is checked after its view, so the page itself is what is missing first.
    expect(fn () => $this->get('/vue/custom-views'))
        ->toThrow(ViewNotAvailableException::class, 'The [fixtures.custom-views-page] view is not available in the Vue front end');

    // A view registered for React only is still missing in the Vue panel.
    ComponentRegistry::registerPages(['fixtures.custom-views-page'], FrontendFramework::React);

    expect(fn () => $this->get('/vue/custom-views'))
        ->toThrow(ViewNotAvailableException::class, 'The [fixtures.custom-views-page] view is not available in the Vue front end');

    ComponentRegistry::registerPages(['fixtures.custom-views-page'], FrontendFramework::Vue);

    expect(fn () => $this->get('/vue/custom-views'))
        ->toThrow(ViewNotAvailableException::class, 'The [fixtures.rating] view is not available in the Vue front end');
});

it('renders a page of a `vue()` panel, with the placeholder for a component the Vue bundle does not have', function (): void {
    Artisan::call('filament:assets');
    ComponentRegistry::checkViews(false);
    $this->actingAs(User::factory()->create());

    visit('/vue/custom-views')
        ->assertSee('[fixtures.custom-views-page] is not available in the Vue front end.')
        ->assertPresent('[data-missing-component="fixtures.custom-views-page"]');
});
