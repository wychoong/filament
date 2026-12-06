<?php

use Filament\Schemas\Components\RenderHook;
use Filament\Schemas\Components\Tabs;
use Filament\Schemas\Components\Tabs\Tab;
use Filament\Schemas\Schema;
use Filament\Support\Facades\FilamentView;
use Filament\Tests\Fixtures\Inertia\Pages\TabsPage;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

/**
 * @return array<array<string, mixed>>
 */
function tabsNodes(TestResponse $response, string $type): array
{
    $nodes = [];

    $find = function (array $node) use (&$find, &$nodes, $type): void {
        if (($node['type'] ?? null) === $type) {
            $nodes[] = $node;
        }

        foreach ($node as $value) {
            if (is_array($value)) {
                $find($value);
            }
        }
    };

    $find($response->inertiaProps('page.content'));

    return $nodes;
}

it('serialises tabs with their header, every tab\'s content and their client-side visibility', function (): void {
    $response = $this->get('/react/tabs')->assertOk();

    [$settings, $vertical] = tabsNodes($response, 'filament-schemas::components.tabs');
    $tabs = tabsNodes($response, 'filament-schemas::components.tabs.tab');

    expect($settings['props'])->toMatchArray([
        'label' => 'Settings',
        'activeTab' => 1,
        'livewireProperty' => null,
        'tabQueryStringKey' => 'tab',
        'isContained' => true,
        'isVertical' => false,
        'hasTabPanels' => true,
    ])
        ->and($vertical['props'])->toMatchArray(['activeTab' => 2, 'isVertical' => true, 'isContained' => false, 'tabQueryStringKey' => null])
        ->and(collect($tabs)->pluck('props.label')->all())->toBe(['General', 'Billing', 'Company', 'First', 'Second'])
        ->and($tabs[0]['props']['icon'])->not->toBeNull()
        ->and($tabs[1]['props']['badge'])->toBe('3')
        ->and($tabs[1]['props']['badgeAttributes']['class'])->toContain('fi-color-danger')
        ->and($tabs[1]['props']['tabKey'])->toBe('billing::data::tab')
        ->and(json_encode($tabs[1]['schemas']))->toContain('data.vat')
        ->and($tabs[2]['visibility'])->not->toBeNull()
        ->and(json_encode($tabs[2]['schemas']))->toContain('data.company_name');
});

it('selects, persists in the query string and reveals tabs in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $page = visit("/{$panel}/tabs?tab=billing::data::tab");

    $page
        ->assertScript('document.querySelector(".fi-sc-tabs .fi-tabs-item.fi-active .fi-tabs-item-label").textContent.trim()', 'Billing')
        ->assertVisible('[id="form.vat"]')
        ->assertScript('document.querySelectorAll(".fi-sc-tabs.fi-vertical .fi-sc-tabs-tab.fi-active").length', 1)
        ->assertScript('document.querySelector(".fi-sc-tabs.fi-vertical .fi-tabs-item.fi-active .fi-tabs-item-label").textContent.trim()', 'Second')
        ->assertScript('document.querySelector(".fi-sc-tabs:not(.fi-vertical) [data-tab-key=\'company::data::tab\']").hidden', true)
        ->click('.fi-sc-tabs:not(.fi-vertical) [data-tab-key="general::data::tab"]')
        ->assertScript('new URL(window.location.href).searchParams.get("tab")', 'general::data::tab')
        ->select('[id="form.kind"]', 'company')
        ->assertScript('document.querySelector(".fi-sc-tabs:not(.fi-vertical) [data-tab-key=\'company::data::tab\']").hidden', false)
        ->click('[data-tab-key="company::data::tab"]')
        ->assertVisible('[id="form.company_name"]')
        ->assertNoJavaScriptErrors();

    $page->screenshot(filename: "inertia-{$panel}-tabs");
})->with(['react', 'vue']);

it('renders and sends only the render hooks that are registered', function (): void {
    $tabs = Tabs::make('Tabs')
        ->startRenderHooks(['test.tabs.start', 'test.tabs.unregistered'])
        ->tabs([Tab::make('One')]);

    FilamentView::registerRenderHook('test.tabs.start', fn (): string => '<span>Start</span>');

    $props = (fn (): array => $this->getFrontendProps())->call($tabs->container(Schema::make(new TabsPage)));

    expect($props['startRenderHooks'])->toBe(['<span>Start</span>'])
        ->and($props['endRenderHooks'])->toBe([]);

    $hookProps = fn (string $name): array => (fn (): array => $this->getFrontendProps())->call(RenderHook::make($name)->container(Schema::make(new TabsPage)));

    expect($hookProps('test.tabs.unregistered')['html'])->toBeNull()
        ->and($hookProps('test.tabs.start')['html'])->toBe('<span>Start</span>');
});
