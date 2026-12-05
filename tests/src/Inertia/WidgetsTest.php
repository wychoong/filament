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

    return $widgets;
}

it('renders the dashboard\'s stats overview and table widgets as data', function (): void {
    Post::factory()->create(['title' => 'Alpha', 'is_published' => true]);
    Post::factory()->create(['title' => 'Bravo', 'is_published' => false]);

    $widgets = dashboardWidgets($this->get('/react')->assertOk());

    expect(array_keys($widgets))->toBe(['posts-stats', 'latest-posts'])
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

it('shows the dashboard\'s widgets in the browser', function (): void {
    Artisan::call('filament:assets');

    Post::factory()->create(['title' => 'Shown in a widget']);

    visit('/react')
        ->assertSee('Posts')
        ->assertSee('All posts')
        ->assertSee('Shown in a widget')
        ->screenshot(filename: 'inertia-dashboard-widgets')
        ->assertNoJavaScriptErrors();
});
