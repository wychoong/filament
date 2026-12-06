<?php

use Filament\Enums\FrontendFramework;
use Filament\Inertia\Assets\ReactComponent;
use Filament\Inertia\Assets\VueComponent;
use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\Exceptions\ViewNotAvailableException;
use Filament\Inertia\FrontendBundle;
use Filament\Inertia\Http\Controllers\PageController;
use Filament\Support\Facades\FilamentAsset;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Log;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

/**
 * A JSON `<script>` of the root view, decoded.
 *
 * @return array<string, mixed> | null
 */
function rootViewJson(string $html, string $selector): ?array
{
    if (! preg_match('/<script ' . $selector . '[^>]*>(.*?)<\/script>/s', $html, $matches)) {
        return null;
    }

    return json_decode(trim($matches[1]), associative: true);
}

it('maps the shared modules of the panel\'s front end in an import map before the bundle', function (string $panel, array $specifiers): void {
    $html = $this->get("/{$panel}/custom-components")->assertOk()->getContent();

    $importMap = rootViewJson($html, 'type="importmap"');

    expect(array_keys($importMap['imports']))->toBe($specifiers)
        ->and(strpos($html, 'type="importmap"'))->toBeLessThan(strpos($html, 'type="module"'));

    foreach ($importMap['imports'] as $specifier => $url) {
        expect($url)->toContain('/js/filament/inertia/')->toContain('?v=');
    }

    $framework = FrontendFramework::from($panel);

    foreach (FrontendBundle::getSharedModules($framework) as $id) {
        expect(file_exists(FrontendBundle::getDistPath($framework) . '/shared/' . basename($id) . '.js'))->toBeTrue();
    }
})->with([
    'react' => ['react', ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client', '@inertiajs/react', '@filament/react']],
    'vue' => ['vue', ['vue', '@inertiajs/vue3', '@filament/vue']],
]);

it('lists the modules registered for the panel\'s front end by view name', function (string $panel): void {
    $html = $this->get("/{$panel}/custom-components")->assertOk()->getContent();

    $modules = rootViewJson($html, 'type="application\/json" id="filament-inertia-component-modules"');

    expect($modules)->toHaveKeys(['fixtures.star-rating', 'fixtures.star-rating-column', 'fixtures.star-rating-entry', 'fixtures.star-rating-widget', 'fixtures.custom-page'])
        ->and($modules['fixtures.star-rating'])->toContain("/js/app/components/{$panel}/fixtures.star-rating.js?v=");
})->with(['react', 'vue']);

it('publishes a registered module with `filament:assets`, under its package and front end', function (): void {
    FilamentAsset::register([
        ReactComponent::make('acme::rating', dirname(__DIR__, 3) . '/build/inertia-components/react/star-rating.js'),
    ], 'acme/rating');

    Artisan::call('filament:assets');

    expect(public_path('js/acme/rating/components/react/acme/rating.js'))->toBeFile()
        ->and(ComponentRegistry::getComponentModules(FrontendFramework::React)['acme::rating'])->toContain('js/acme/rating/components/react/acme/rating.js?v=')
        ->and(ComponentRegistry::getComponentModules(FrontendFramework::Vue))->not->toHaveKey('acme::rating')
        ->and(FilamentAsset::getScripts(['acme/rating'])[0]->isLoadedOnRequest())->toBeTrue();
});

it('serves a module that is already in the public directory where it is, without copying it', function (): void {
    $file = public_path('filament/components/react/served-in-place.js');
    @mkdir(dirname($file), recursive: true);
    file_put_contents($file, 'export default function ServedInPlace() { return null }');

    FilamentAsset::register([ReactComponent::make('acme.served-in-place', $file)]);

    Artisan::call('filament:assets');

    expect(ComponentRegistry::getComponentModules(FrontendFramework::React)['acme.served-in-place'])
        ->toStartWith(asset('filament/components/react/served-in-place.js') . '?v=')
        ->and(file_get_contents($file))->toContain('ServedInPlace')
        ->and(public_path('js/app/components/react/acme.served-in-place.js'))->not->toBeFile();

    unlink($file);
});

it('lists every view name a module provides, and refuses built-in names', function (): void {
    Log::spy();

    FilamentAsset::register([
        ReactComponent::make('acme-components', '/tmp/acme-components.js')
            ->views(['acme.stars', 'acme.hearts', 'filament-forms::components.text-input']),
    ], 'acme/components');

    $modules = ComponentRegistry::getComponentModules(FrontendFramework::React);

    expect($modules)->toHaveKeys(['acme.stars', 'acme.hearts'])
        ->and($modules['acme.stars'])->toBe($modules['acme.hearts'])
        ->and($modules)->not->toHaveKey('filament-forms::components.text-input');

    Log::shouldHaveReceived('warning')->once()->withArgs(fn (string $message): bool => str_contains($message, '[filament-forms::components.text-input]'));
});

it('counts a registered module as available on the server, for its front end only', function (): void {
    expect(ComponentRegistry::hasComponent('fixtures.star-rating', FrontendFramework::React))->toBeTrue()
        ->and(ComponentRegistry::hasPage('fixtures.custom-page', FrontendFramework::Vue))->toBeTrue()
        ->and(ComponentRegistry::hasComponent('acme.vue-only', FrontendFramework::React))->toBeFalse();

    FilamentAsset::register([VueComponent::make('acme.vue-only', '/tmp/acme-vue-only.js')]);

    expect(ComponentRegistry::hasComponent('acme.vue-only', FrontendFramework::Vue))->toBeTrue()
        ->and(ComponentRegistry::hasComponent('acme.vue-only', FrontendFramework::React))->toBeFalse();
});

it('throws in tests for a custom view with no registered module', function (): void {
    $this->withoutExceptionHandling();

    $this->get('/react/missing-module');
})->throws(ViewNotAvailableException::class, '[fixtures.broken-module]');

it('sends the custom field, entry, column and widget with their state and data', function (string $panel): void {
    Post::factory()->create(['title' => 'Four stars', 'rating' => 4]);

    $response = $this->get("/{$panel}/custom-components")
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.content.components.0.schemas.default.components.0.schemas.default.components.0.type', 'fixtures.star-rating')
            ->where('page.content.components.0.schemas.default.components.0.schemas.default.components.0.statePath', 'data.rating')
            ->where('page.content.components.0.schemas.default.components.0.schemas.default.components.0.props.max', 5)
            ->where('page.content.components.0.schemas.default.components.0.schemas.default.components.0.props.isLive', true)
            ->where('page.content.components.1.schemas.default.components.0.type', 'fixtures.star-rating-entry')
            ->where('page.content.components.1.schemas.default.components.0.props.state', 4)
            ->where('table.columns.1.type', 'fixtures.star-rating-column')
            ->where('table.records.0.cells.1.props.state', 4));

    // The widgets' content is a prop of its own, as the browser asks for it.
    $widgets = $this->get("/{$panel}/custom-components", [
        'X-Inertia' => 'true',
        'X-Inertia-Partial-Component' => 'filament-panels::pages.page',
        'X-Inertia-Partial-Data' => 'widgets',
    ])->assertOk()->json('props.widgets');

    expect($response->inertiaProps('page.headerWidgets.components.0.props.widget'))->toBe('star-rating-widget')
        ->and($widgets['star-rating-widget'])->toMatchArray([
            'view' => 'fixtures.star-rating-widget',
            'viewData' => ['average' => 4.0],
        ]);
})->with(['react', 'vue']);

it('refreshes the schema when the custom field changes, and validates and saves it', function (): void {
    $this->post('/react/custom-components', [
        '_state' => ['data' => ['rating' => 3, 'summary' => null]],
        '_updated' => 'data.rating',
        '_old' => null,
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page->where('page.state.data.summary', 'Rated 3 of 5')->etc());

    $this->post('/react/custom-components', [
        '_method_name' => 'save',
        '_state' => ['data' => ['rating' => null, 'summary' => null]],
    ])
        ->assertInertia(fn (AssertableInertia $page) => $page->where('errors', fn ($errors): bool => collect($errors)->has('data.rating'))->etc());
});

it('renders a custom page view with the page\'s plain view data and header actions', function (string $panel): void {
    $this->get("/{$panel}/custom-page")
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('fixtures.custom-page')
            ->where('page.viewData', ['greeting' => 'Hello from a custom page'])
            ->where('page.headerActions.0.name', 'wave'));
})->with(['react', 'vue']);

/**
 * The URLs the page requested, of the given kind (`performance` resource entries).
 */
function requestedUrlsScript(string $needle): string
{
    return 'performance.getEntriesByType("resource").map((entry) => entry.name).filter((name) => name.includes(' . json_encode($needle) . ')).length';
}

it('renders, edits, validates and saves an application\'s own field, and shows its entry, column and widget', function (string $panel): void {
    Artisan::call('filament:assets');

    Post::factory()->create(['title' => 'Four stars', 'rating' => 4]);

    $label = ($panel === 'react') ? 'React' : 'Vue';

    visit("/{$panel}/custom-components")
        ->assertSee('Your rating')
        ->assertSee('Pick from one to five stars.')
        ->assertVisible('.fixture-rating [data-star="5"]')
        ->assertSeeIn('.fixture-rating-entry', '★★★★ (4 / 5)')
        ->assertVisible('.fixture-rating-column[data-rating="4"]')
        ->assertSeeIn('.fixture-rating-widget', '4 / 5')
        ->click('Save')
        ->assertSee('The your rating field is required.')
        ->click('.fixture-rating [data-star="3"]')
        ->assertValue('input[id$="summary"]', 'Rated 3 of 5')
        ->assertScript('document.querySelector(\'.fixture-rating [data-star="3"]\').getAttribute("aria-checked")', 'true')
        ->click('Save')
        ->assertSee('Saved a rating of 3')
        ->assertDontSee('The your rating field is required.')
        ->assertScript(requestedUrlsScript("/components/{$panel}/fixtures.star-rating.js"), 1)
        // One copy of the framework: the components import the bundle's shared entries, not their own.
        ->assertScript(requestedUrlsScript(($panel === 'react') ? '/js/filament/inertia/shared/filament-react.js' : '/js/filament/inertia/vue/shared/filament-vue.js'), 1)
        ->assertDontSee("is not available in the {$label} front end")
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);

it('loads a component\'s module only on a page that renders it', function (string $panel): void {
    Artisan::call('filament:assets');

    visit("/{$panel}/spike")
        ->assertSee('Spike')
        ->assertScript(requestedUrlsScript('/components/'), 0)
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);

it('renders an application\'s own page component in Filament\'s page layout, with its header actions', function (string $panel): void {
    Artisan::call('filament:assets');

    visit("/{$panel}/custom-page")
        ->assertSeeIn('.fi-header-heading', 'Custom page')
        ->assertSeeIn('.fixture-custom-page', 'Hello from a custom page')
        ->click('Wave')
        ->assertSee('Waved back')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);

it('shows the placeholder when a registered module cannot be loaded', function (string $panel): void {
    Artisan::call('filament:assets');

    FilamentAsset::register([
        ReactComponent::make('fixtures.broken-module', public_path('filament/components/react/does-not-exist.js')),
        VueComponent::make('fixtures.broken-module', public_path('filament/components/vue/does-not-exist.js')),
    ]);

    $label = ($panel === 'react') ? 'React' : 'Vue';

    visit("/{$panel}/missing-module")
        ->assertSee("[fixtures.broken-module] is not available in the {$label} front end.")
        ->assertVisible('.fi-inertia-missing-component[data-missing-component="fixtures.broken-module"]');
})->with(['react', 'vue']);

it('scaffolds a class and its React or Vue component, and prints how to register and build it', function (string $type, string $framework, string $classPath, string $componentPath, string $view): void {
    $files = [app_path($classPath), resource_path($componentPath)];

    try {
        $this->artisan('make:filament-inertia-component', ['name' => 'Rating', '--type' => $type, "--{$framework}" => true, '--no-interaction' => true])
            ->expectsOutputToContain("Filament {$framework} component [{$view}] created successfully.")
            ->expectsOutputToContain(($framework === 'vue' ? 'VueComponent' : 'ReactComponent') . "::make('{$view}', public_path('filament/components/{$framework}/rating.js')),")
            ->assertSuccessful();

        expect(file_get_contents($files[0]))->toContain("protected string \$view = '{$view}';")
            ->and(file_get_contents($files[1]))->toContain($framework === 'vue' ? "from '@filament/vue'" : "from '@filament/react'");

        $this->artisan('make:filament-inertia-component', ['name' => 'Rating', '--type' => $type, "--{$framework}" => true, '--no-interaction' => true])
            ->assertFailed();
    } finally {
        array_map(fn (string $file) => @unlink($file), $files);
    }
})->with([
    'field (React)' => ['field', 'react', 'Filament/Forms/Components/Rating.php', 'js/filament/rating.tsx', 'filament.components.rating'],
    'column (Vue)' => ['column', 'vue', 'Filament/Tables/Columns/Rating.php', 'js/filament/rating.vue', 'filament.components.rating'],
    'entry (React)' => ['entry', 'react', 'Filament/Infolists/Components/Rating.php', 'js/filament/rating.tsx', 'filament.components.rating'],
    'page (Vue)' => ['page', 'vue', 'Filament/Pages/Rating.php', 'js/filament/rating.vue', 'filament.pages.rating'],
    'widget (React)' => ['widget', 'react', 'Filament/Widgets/Rating.php', 'js/filament/rating.tsx', 'filament.widgets.rating'],
]);

it('imports a module from the Vite preset\'s dev server while it runs, and loads its client', function (): void {
    $file = public_path('filament/components/react/dev-rating.js');
    $hotFile = public_path('filament-components-react.hot');

    FilamentAsset::register([ReactComponent::make('acme.dev-rating', $file)]);

    file_put_contents($hotFile, json_encode([
        'url' => 'http://localhost:5173',
        'outDir' => dirname($file),
        'entries' => ['dev-rating' => '/resources/js/filament/dev-rating.tsx'],
    ]));

    try {
        expect(ComponentRegistry::getComponentModules(FrontendFramework::React)['acme.dev-rating'])->toBe('http://localhost:5173/resources/js/filament/dev-rating.tsx');

        $html = $this->get('/react/custom-components')->assertOk()->getContent();

        expect($html)->toContain('src="http://localhost:5173/@vite/client"')
            ->and($this->get('/vue/custom-components')->getContent())->not->toContain('@vite/client');
    } finally {
        unlink($hotFile);
    }

    expect(ComponentRegistry::getComponentModules(FrontendFramework::React)['acme.dev-rating'])->toStartWith(asset('filament/components/react/dev-rating.js'));
});
