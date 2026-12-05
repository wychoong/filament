<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\ActionRequests;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

/**
 * Each widget's props on the page (its place in the grid, whether it is lazy, its polling interval), merged with
 * its content from the `widgets` prop, the deferred ones included (asked for as the browser asks for them).
 *
 * @return array<string, array<string, mixed>>
 */
function dashboardWidgets(TestResponse $response): array
{
    $widgets = [];

    $find = function (array $node) use (&$find, &$widgets): void {
        if ((($node['type'] ?? null) === 'filament-schemas::components.livewire') && filled($node['props']['widget'] ?? null)) {
            $widgets[$node['props']['widget']] = $node['props'];
        }

        foreach ($node as $value) {
            if (is_array($value)) {
                $find($value);
            }
        }
    };

    $find($response->inertiaProps('page.content'));

    $page = $response->viewData('page');
    $url = parse_url($page['url'], PHP_URL_PATH) . (filled($query = parse_url($page['url'], PHP_URL_QUERY)) ? "?{$query}" : '');

    $contents = test()->get($url, [
        'X-Inertia' => 'true',
        'X-Inertia-Partial-Component' => $page['component'],
        'X-Inertia-Partial-Data' => 'widgets',
    ])->assertOk()->json('props.widgets');

    foreach ($widgets as $key => $props) {
        $widgets[$key] = [...$props, ...($contents[$key] ?? [])];
    }

    return $widgets;
}

it('renders the dashboard\'s stats overview and table widgets as data', function (): void {
    Post::factory()->create(['title' => 'Alpha', 'is_published' => true]);
    Post::factory()->create(['title' => 'Bravo', 'is_published' => false]);

    $widgets = dashboardWidgets($this->get('/react')->assertOk());

    expect(array_keys($widgets))->toBe(['posts-stats', 'latest-posts', 'posts-chart'])
        ->and(json_encode($widgets['posts-stats']['content']))->toContain('filament-widgets::stats-overview-widget.stat')
        ->and(collect($widgets['posts-stats']['content']['components'][0]['schemas']['default']['components'])->pluck('props.value')->all())->toBe(['2', '1'])
        ->and($widgets['latest-posts']['table']['queryString']['search'])->toBe('latest_posts_search')
        ->and($widgets['latest-posts']['table']['records'][0]['actions'][0]['mount']['context'])->toMatchArray(['table' => true, 'widget' => 'latest-posts']);

    $titles = fn (TestResponse $response): array => collect(dashboardWidgets($response)['latest-posts']['table']['records'])
        ->map(fn (array $record): string => str_contains(json_encode($record['cells']), 'Alpha') ? 'Alpha' : 'Bravo')
        ->all();

    expect($titles($this->get('/react?latest_posts_search=Bravo')))->toBe(['Bravo']);
});

it('sends each widget\'s place in the page\'s widget grid and a table widget\'s simple pagination', function (): void {
    Post::factory()->count(12)->create();

    $widgets = dashboardWidgets($this->get('/react')->assertOk());

    expect($widgets['posts-stats']['widgetGridColumn']['class'])->toContain('fi-grid-col')
        ->and($widgets['latest-posts']['table']['pagination'])->toMatchArray(['lastPage' => null, 'overview' => null, 'onFirstPage' => true])
        ->and($widgets['latest-posts']['table']['pagination']['hasMorePages'])->toBeTrue()
        ->and($widgets['latest-posts']['table']['queryString']['page'])->toBe('latest_posts_page');
});

it('runs a table widget\'s record action with the widget named in the action, and refuses an unknown widget', function (): void {
    $post = Post::factory()->create(['title' => 'Alpha']);

    ActionRequests::open('/react', ['name' => 'delete', 'context' => ['table' => true, 'widget' => 'latest-posts', 'recordKey' => (string) $post->getKey()]])
        ->assertOk()
        ->assertJsonPath('props.actions.modals.0.name', 'delete');

    ActionRequests::run('/react', ['name' => 'delete', 'context' => ['table' => true, 'widget' => 'latest-posts', 'recordKey' => (string) $post->getKey()]])
        ->assertOk();

    $this->assertSoftDeleted($post);

    ActionRequests::run('/react', ['name' => 'delete', 'context' => ['table' => true, 'widget' => 'unknown-widget', 'recordKey' => (string) $post->getKey()]])
        ->assertNotFound();
});

it('refreshes a live field in a table widget\'s modal with the widget\'s open actions restored, then runs the action', function (): void {
    $post = Post::factory()->create(['title' => 'Old']);
    $rename = ['name' => 'rename', 'context' => ['table' => true, 'recordKey' => (string) $post->getKey(), 'widget' => 'latest-posts'], 'data' => ['title' => 'New Title', 'title2' => null]];

    ActionRequests::open('/react', [...$rename, 'data' => []])
        ->assertOk()
        ->assertJsonPath('props.actions.mountedActions.0.data.title', 'Old');

    $this->post('/react', [
        '_state' => [],
        '_updated' => 'mountedActions.0.data.title',
        '_old' => 'Old',
        '_action' => $rename,
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.mountedActions.0.data.title2', 'new-title')
            ->where('actions.mountedActions.0.context.widget', 'latest-posts')
            ->etc());

    ActionRequests::run('/react', [...$rename, 'data' => ['title' => 'New Title', 'title2' => 'new-title']])
        ->assertOk();

    expect($post->refresh())->title->toBe('New Title')->title2->toBe('new-title');
});

it('defers lazy widgets and sends each widget\'s polling interval', function (): void {
    Post::factory()->create(['title' => 'Alpha', 'rating' => 2]);

    $response = $this->get('/react')->assertOk();
    $page = $response->viewData('page');

    expect(array_keys($page['props']['widgets']))->toBe(['latest-posts'])
        ->and($page['deferredProps'] ?? [])->toBe(['widgets' => ['widgets.posts-stats', 'widgets.posts-chart']]);

    $widgets = dashboardWidgets($response);

    expect($widgets['posts-stats'])->toMatchArray(['isLazy' => true, 'pollingInterval' => 5000])
        ->and($widgets['posts-chart'])->toMatchArray(['isLazy' => true, 'pollingInterval' => 2000])
        ->and($widgets['latest-posts'])->toMatchArray(['isLazy' => false, 'pollingInterval' => null])
        // A widget's content carries the icons it uses, as it is not part of the page's prop.
        ->and($widgets['latest-posts']['icons'])->toHaveKey($widgets['latest-posts']['table']['search']['icon']);

    // One widget is reloaded alone, as polling does.
    $this->get('/react', [
        'X-Inertia' => 'true',
        'X-Inertia-Partial-Component' => $page['component'],
        'X-Inertia-Partial-Data' => 'widgets.posts-chart',
    ])
        ->assertOk()
        ->assertJsonPath('props.widgets.posts-chart.widgetClass', 'fi-wi-chart')
        ->assertJsonMissingPath('props.widgets.posts-stats')
        ->assertJsonMissingPath('props.widgets.latest-posts');
});

it('sends a chart widget\'s data, options and filter, and reads the filter from its own query string parameter', function (): void {
    Post::factory()->create(['rating' => 2, 'is_published' => true]);
    Post::factory()->count(2)->create(['rating' => 2, 'is_published' => false]);

    $chart = dashboardWidgets($this->get('/react')->assertOk())['posts-chart']['chart'];

    expect($chart)->toMatchArray([
        'type' => 'bar',
        'heading' => 'Posts by rating',
        'filter' => 'all',
        'filterParameter' => 'posts_chart_filter',
        'isEmpty' => false,
    ])
        ->and($chart['filters'])->toBe([['value' => 'all', 'label' => 'All posts'], ['value' => 'published', 'label' => 'Published']])
        ->and($chart['cachedData']['datasets'][0]['data'])->toBe([0, 0, 3, 0, 0, 0])
        ->and($chart['frameClass'])->toContain('fi-wi-chart-frame')
        ->and($chart['componentSrc'])->toContain('chart');

    $chart = dashboardWidgets($this->get('/react?posts_chart_filter=published')->assertOk())['posts-chart']['chart'];

    expect($chart['filter'])->toBe('published')
        ->and($chart['cachedData']['datasets'][0]['data'])->toBe([0, 0, 1, 0, 0, 0]);

    $stat = dashboardWidgets($this->get('/react')->assertOk())['posts-stats']['content']['components'][0]['schemas']['default']['components'][0]['props'];

    expect($stat['chart'])->toMatchArray(['labels' => [0, 1, 2, 3], 'values' => [1, 3, 2, 3]])
        ->and($stat['chart']['componentSrc'])->toContain('stats-overview/stat/chart');
});

it('shows the dashboard\'s widgets in the browser, loading lazy ones, drawing charts and polling', function (): void {
    Artisan::call('filament:assets');

    Post::factory()->create(['title' => 'Shown in a widget', 'rating' => 2]);

    $page = visit('/react');

    $page
        ->assertSee('Shown in a widget')
        ->assertSee('All posts')
        ->assertSee('Posts by rating')
        ->assertScript('Boolean(document.querySelector(".fi-wi-chart canvas").offsetHeight)', true)
        ->assertScript('document.querySelectorAll(".fi-wi-stats-overview-stat-chart canvas").length', 1)
        ->assertScript('document.querySelector(".fi-wi-chart .fi-async-component").dataset.loading', 'false')
        ->assertNoJavaScriptErrors();

    Post::factory()->create(['title' => 'Created meanwhile', 'rating' => 4]);

    // The chart widget polls every two seconds, and its new data reaches the chart.
    $page
        ->assertScript('new Promise((resolve) => setTimeout(() => resolve(performance.getEntriesByType("resource").filter((entry) => (entry.initiatorType === "xmlhttprequest") && (new URL(entry.name).pathname === "/react")).length >= 2), 2600))', true)
        ->select('.fi-wi-chart-filter select', 'published')
        ->assertScript('new URL(window.location.href).searchParams.get("posts_chart_filter")', 'published')
        ->assertNoJavaScriptErrors();

    $page->screenshot(filename: 'inertia-dashboard-widgets');
});
