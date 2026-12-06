<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Resources\RelationManagers\RelationGroup;
use Filament\Tests\Fixtures\Inertia\Resources\Users\Pages\EditUser;
use Filament\Tests\Fixtures\Inertia\Resources\Users\RelationManagers\PostsRelationManager;
use Filament\Tests\Fixtures\Inertia\Resources\Users\RelationManagers\PublishedPostsRelationManager;
use Filament\Tests\Fixtures\Inertia\Resources\Users\UserResource;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\ActionRequests;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs($this->user = User::factory()->create(['name' => 'Owner']));
});

afterEach(function (): void {
    UserResource::$relationsUsing = null;
    EditUser::$combinesRelationManagerTabsWithContent = false;
});

/**
 * Every node of a type in the page's content, in order.
 *
 * @return array<array<string, mixed>>
 */
function contentNodes(TestResponse $response, string $type): array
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

/**
 * @return array<string, mixed>
 */
function relationManagerNode(TestResponse $response): array
{
    $find = function (array $node) use (&$find): ?array {
        if (($node['type'] ?? null) === 'filament-schemas::components.livewire') {
            return $node;
        }

        foreach ($node as $value) {
            if (is_array($value) && ($found = $find($value))) {
                return $found;
            }
        }

        return null;
    };

    return $find($response->inertiaProps('page.content')) ?? [];
}

it('renders a relation manager\'s table on an edit page, with its actions naming the relation manager', function (): void {
    Post::factory()->create(['author_id' => $this->user->getKey(), 'title' => 'Mine']);
    Post::factory()->create(['title' => 'Someone else\'s']);

    $node = relationManagerNode($this->get("/react/users/{$this->user->getKey()}/edit")->assertOk());

    expect($node['props']['relationManager'])->toBe('posts')
        ->and(json_encode($node['props']['table']['records']))->toContain('Mine')
        ->and(json_encode($node['props']['table']['records']))->not->toContain('Someone else')
        ->and($node['props']['table']['queryString']['search'])->toBe('posts_search')
        ->and($node['props']['table']['records'][0]['actions'][0]['mount']['context'])->toMatchArray(['table' => true, 'relationManager' => 'posts']);
});

it('reads the relation manager\'s table state from its own query string parameters', function (): void {
    Post::factory()->create(['author_id' => $this->user->getKey(), 'title' => 'Alpha']);
    Post::factory()->create(['author_id' => $this->user->getKey(), 'title' => 'Bravo']);

    $titles = fn (TestResponse $response): array => collect(relationManagerNode($response)['props']['table']['records'])
        ->map(fn (array $record): string => json_encode($record['cells']))
        ->map(fn (string $cells): string => str_contains($cells, 'Alpha') ? 'Alpha' : 'Bravo')
        ->all();

    expect($titles($this->get("/react/users/{$this->user->getKey()}/edit?posts_search=Bravo")))->toBe(['Bravo'])
        ->and($titles($this->get("/react/users/{$this->user->getKey()}/edit?search=Bravo")))->toBe(['Alpha', 'Bravo'])
        ->and($titles($this->get("/react/users/{$this->user->getKey()}/edit?posts_sort=title:desc")))->toBe(['Bravo', 'Alpha']);
});

it('creates, edits and deletes related records through the relation manager\'s actions', function (): void {
    $url = "/react/users/{$this->user->getKey()}/edit";
    $context = ['table' => true, 'relationManager' => 'posts'];

    ActionRequests::open($url, ['name' => 'create', 'context' => $context])
        ->assertOk()
        ->assertJsonPath('props.actions.modals.0.name', 'create')
        ->assertJsonPath('props.actions.mountedActions.0.context.relationManager', 'posts');

    ActionRequests::run($url, ['name' => 'create', 'context' => $context, 'data' => ['title' => '']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => collect($errors)->keys()->all() === ['mountedActions.0.data.title'])
            ->etc());

    ActionRequests::run($url, ['name' => 'create', 'context' => $context, 'data' => ['title' => 'Related']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.mountedActions', [])
            ->etc());

    $post = Post::query()->where('title', 'Related')->firstOrFail();
    expect($post->author_id)->toBe($this->user->getKey());

    ActionRequests::run($url, ['name' => 'edit', 'context' => [...$context, 'recordKey' => (string) $post->getKey()], 'data' => ['title' => 'Renamed']])
        ->assertOk();
    expect($post->refresh()->title)->toBe('Renamed');

    ActionRequests::run($url, ['name' => 'delete', 'context' => [...$context, 'recordKey' => (string) $post->getKey()]])
        ->assertOk();
    $this->assertSoftDeleted($post);
});

it('refuses a relation manager the page does not have, and a record outside the relationship', function (): void {
    $url = "/react/users/{$this->user->getKey()}/edit";
    $foreign = Post::factory()->create(['title' => 'Foreign']);

    ActionRequests::run($url, ['name' => 'create', 'context' => ['table' => true, 'relationManager' => 'comments']])
        ->assertNotFound();

    ActionRequests::run($url, ['name' => 'delete', 'context' => ['table' => true, 'relationManager' => 'posts', 'recordKey' => (string) $foreign->getKey()]])
        ->assertOk();
    $this->assertNotSoftDeleted($foreign);

    ActionRequests::run($url, ['name' => 'create', 'context' => ['table' => true, 'relationManager' => ['posts']]])
        ->assertStatus(400);
});

it('searches and creates related records in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    Post::factory()->create(['author_id' => $this->user->getKey(), 'title' => 'Existing related post']);

    $page = visit("/{$panel}/users/{$this->user->getKey()}/edit");

    $page
        ->assertSee('Existing related post')
        ->type('.fi-resource-relation-manager .fi-ta-search-field input', 'nothing matches')
        ->assertDontSee('Existing related post')
        ->assertScript('new URL(window.location.href).searchParams.get("posts_search")', 'nothing matches')
        ->clear('.fi-resource-relation-manager .fi-ta-search-field input')
        ->assertSee('Existing related post')
        ->click('.fi-resource-relation-manager .fi-ta-header button:has-text("New post")')
        ->type('[id="mountedActionSchema0.title"]', 'Created in the browser')
        ->click('.fi-modal-footer-actions button[type="submit"]')
        ->assertSee('Created in the browser')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);

it('sends the record sub-navigation of an Inertia resource page and renders it in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $this->get("/react/users/{$this->user->getKey()}/edit")
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.subNavigation.position', 'start')
            ->where('page.subNavigation.groups.0.items.0.isActive', true)
            ->where('page.subNavigation.groups.0.items.0.url', url("/react/users/{$this->user->getKey()}/edit"))
            ->etc());

    visit("/{$panel}/users/{$this->user->getKey()}/edit")
        ->assertVisible('.fi-page-sub-navigation-sidebar [aria-current="page"]')
        ->assertScript('document.querySelectorAll(".fi-page-sub-navigation-sidebar .fi-sidebar-item").length', 2)
        ->assertScript('document.querySelector(".fi-page-sub-navigation-sidebar .fi-sidebar-item:not(.fi-active)").textContent.trim()', 'All users')
        ->click('.fi-page-sub-navigation-sidebar a:has-text("All users")')
        ->assertPathIs("/{$panel}/users")
        ->assertSee('Owner')
        ->assertMissing('.fi-page-sub-navigation-sidebar')
        ->assertNoJavaScriptErrors();

    // On a small screen the items are in a dropdown. Its trigger is clicked from a script: Pest Browser's `click()`
    // on it never returns at this viewport size (with either front end).
    $mobile = visit("/{$panel}/users/{$this->user->getKey()}/edit");
    $mobile->resize(375, 812);
    $mobile
        ->assertVisible('.fi-page-sub-navigation-dropdown .fi-dropdown-trigger button')
        ->script('document.querySelector(".fi-page-sub-navigation-dropdown .fi-dropdown-trigger button").click()');

    $mobile
        ->assertVisible('.fi-dropdown-list-item:has-text("All users")')
        ->click('.fi-dropdown-list-item:has-text("All users")')
        ->assertPathIs("/{$panel}/users")
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);

it('renders several relation managers as tabs, with only the selected one built and the selection in the query string', function (): void {
    Post::factory()->create(['author_id' => $this->user->getKey(), 'title' => 'Draft post', 'is_published' => false]);
    Post::factory()->create(['author_id' => $this->user->getKey(), 'title' => 'Live post', 'is_published' => true]);

    $url = "/react/users/{$this->user->getKey()}/edit";

    $response = $this->get($url)->assertOk();
    [$tabs] = contentNodes($response, 'filament-schemas::components.tabs');
    $tabNodes = contentNodes($response, 'filament-schemas::components.tabs.tab');

    expect($tabs['props'])->toMatchArray([
        'livewireProperty' => 'activeRelationManager',
        'activeTabKey' => '0',
        'isContained' => false,
    ])
        ->and($response->inertiaProps('page.queryStringParameters.activeRelationManager'))->toBe('relation')
        ->and(collect($tabNodes)->pluck('props.label')->all())->toBe(['Posts', 'Published posts'])
        ->and(collect($tabNodes)->pluck('props.isActive')->all())->toBe([true, false])
        ->and($tabNodes[1]['props']['badge'])->toBe('1')
        ->and($tabNodes[1]['props']['badgeAttributes']['class'])->toContain('fi-color-success')
        ->and($tabNodes[1]['props']['icon'])->not->toBeNull()
        ->and($tabNodes[1]['schemas'])->toBeEmpty()
        ->and(collect(contentNodes($response, 'filament-schemas::components.livewire'))->pluck('props.relationManager')->all())->toBe(['posts']);

    $response = $this->get("{$url}?relation=1")->assertOk();

    expect(contentNodes($response, 'filament-schemas::components.tabs')[0]['props']['activeTabKey'])->toBe('1')
        ->and(collect(contentNodes($response, 'filament-schemas::components.livewire'))->pluck('props.relationManager')->all())->toBe(['published-posts'])
        ->and(json_encode(relationManagerNode($response)['props']['table']['records']))->toContain('Live post')
        ->and(json_encode(relationManagerNode($response)['props']['table']['records']))->not->toContain('Draft post');

    // An action of the relation manager that is not selected is still resolved from the page's relation managers.
    ActionRequests::open("{$url}?relation=1", ['name' => 'create', 'context' => ['table' => true, 'relationManager' => 'posts']])
        ->assertOk()
        ->assertJsonPath('props.actions.modals.0.name', 'create');
});

it('combines the relation manager tabs with the form when the page asks for it', function (): void {
    EditUser::$combinesRelationManagerTabsWithContent = true;

    $url = "/react/users/{$this->user->getKey()}/edit";

    $response = $this->get($url)->assertOk();
    $tabNodes = contentNodes($response, 'filament-schemas::components.tabs.tab');

    expect(collect($tabNodes)->pluck('props.tabKey')->all())->toBe(['', '0', '1'])
        ->and(collect($tabNodes)->pluck('props.isActive')->all())->toBe([true, false, false])
        ->and($tabNodes[0]['props']['label'])->toBe('Edit')
        ->and(json_encode($tabNodes[0]['schemas']))->toContain('data.name')
        ->and(contentNodes($response, 'filament-schemas::components.livewire'))->toBeEmpty();

    $response = $this->get("{$url}?relation=0")->assertOk();
    $tabNodes = contentNodes($response, 'filament-schemas::components.tabs.tab');

    expect(collect($tabNodes)->pluck('props.isActive')->all())->toBe([false, true, false])
        ->and(json_encode($response->inertiaProps('page.content')))->not->toContain('data.name')
        ->and($response->inertiaProps('page.state.data.name'))->toBe('Owner')
        ->and(relationManagerNode($response)['props']['relationManager'])->toBe('posts');

    // The form can still be saved while a relation manager's tab is selected.
    $this->post("{$url}?relation=0", ['_method_name' => 'save', '_state' => ['data' => ['name' => 'Renamed']]])
        ->assertOk();

    expect($this->user->refresh()->name)->toBe('Renamed');
});

it('renders a relation group as one tab holding its relation managers, or without tabs when it is alone', function (): void {
    UserResource::$relationsUsing = [
        RelationGroup::make('All posts', [
            PostsRelationManager::class,
            PublishedPostsRelationManager::class,
        ]),
    ];

    $url = "/react/users/{$this->user->getKey()}/edit";

    $response = $this->get($url)->assertOk();

    expect(contentNodes($response, 'filament-schemas::components.tabs'))->toBeEmpty()
        ->and(collect(contentNodes($response, 'filament-schemas::components.livewire'))->pluck('props.relationManager')->all())->toBe(['posts', 'published-posts']);

    UserResource::$relationsUsing = [
        PostsRelationManager::class,
        RelationGroup::make('All posts', [
            PostsRelationManager::class,
            PublishedPostsRelationManager::class,
        ]),
    ];

    $response = $this->get("{$url}?relation=1")->assertOk();

    expect(collect(contentNodes($response, 'filament-schemas::components.tabs.tab'))->pluck('props.label')->all())->toBe(['Posts', 'All posts'])
        ->and(collect(contentNodes($response, 'filament-schemas::components.livewire'))->pluck('props.relationManager')->all())->toBe(['posts', 'published-posts']);

    ActionRequests::open("{$url}?relation=1", ['name' => 'create', 'context' => ['table' => true, 'relationManager' => 'posts']])
        ->assertOk()
        ->assertJsonPath('props.actions.modals.0.name', 'create');
});

it('filters a relation manager\'s table from its own query string parameters, not the page\'s', function (): void {
    Post::factory()->create(['author_id' => $this->user->getKey(), 'title' => 'Draft post', 'is_published' => false]);
    Post::factory()->create(['author_id' => $this->user->getKey(), 'title' => 'Live post', 'is_published' => true]);

    $url = "/react/users/{$this->user->getKey()}/edit";

    $table = relationManagerNode($this->get("{$url}?posts_filters[is_published][value]=0")->assertOk())['props']['table'];

    expect(json_encode($table['records']))->toContain('Draft post')
        ->and(json_encode($table['records']))->not->toContain('Live post')
        ->and($table['queryString']['filters'])->toBe('posts_filters')
        ->and($table['filters']['state'])->toMatchArray(['is_published' => ['value' => '0']])
        ->and($table['filters']['activeCount'])->toBe(1);

    $table = relationManagerNode($this->get("{$url}?filters[is_published][value]=0")->assertOk())['props']['table'];

    expect(json_encode($table['records']))->toContain('Live post');
});

it('refreshes a live field in a relation manager\'s modal with the relation manager\'s open actions restored', function (): void {
    $url = "/react/users/{$this->user->getKey()}/edit";
    $create = ['name' => 'create', 'context' => ['table' => true, 'relationManager' => 'posts'], 'data' => ['title' => 'Hello World', 'title2' => null]];

    $this->post($url, [
        '_state' => [],
        '_updated' => 'mountedActions.0.data.title',
        '_old' => null,
        '_action' => $create,
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.mountedActions.0.data.title2', 'hello-world')
            ->where('actions.mountedActions.0.context.relationManager', 'posts')
            ->where('actions.modals.0.name', 'create')
            ->etc());

    // The relation manager must exist on the page, and the action must be open on it.
    $this->post($url, [
        '_state' => [],
        '_updated' => 'mountedActions.0.data.title',
        '_old' => null,
        '_action' => [...$create, 'context' => ['table' => true, 'relationManager' => 'comments']],
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertNotFound();

    $this->post($url, [
        '_state' => [],
        '_updated' => 'mountedActions.1.data.title',
        '_old' => null,
        '_action' => $create,
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertForbidden();
});

it('switches relation manager tabs, filters a relation manager and refreshes a live modal field in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    Post::factory()->create(['author_id' => $this->user->getKey(), 'title' => 'Draft post', 'is_published' => false]);
    Post::factory()->create(['author_id' => $this->user->getKey(), 'title' => 'Live post', 'is_published' => true]);

    $page = visit("/{$panel}/users/{$this->user->getKey()}/edit");

    $page
        ->assertSee('Draft post')
        ->assertScript('document.querySelector(".fi-sc-tabs .fi-tabs-item.fi-active").textContent.trim()', 'Posts')
        ->type('[id="form.name"]', 'Typed but not saved')
        ->click('.fi-sc-tabs .fi-tabs-item:has-text("Published posts")')
        ->assertDontSee('Draft post')
        ->assertScript('document.querySelector(".fi-sc-tabs .fi-tabs-item.fi-active .fi-tabs-item-label").textContent.trim()', 'Published posts')
        ->assertSee('Live post')
        ->assertScript('new URL(window.location.href).searchParams.get("relation")', '1')
        ->assertValue('[id="form.name"]', 'Typed but not saved')
        ->click('.fi-sc-tabs .fi-tabs-item:has-text("Posts"):not(:has-text("Published"))')
        ->assertSee('Draft post')
        ->click('.fi-resource-relation-manager .fi-ta-filters-dropdown .fi-dropdown-trigger button')
        ->select('.fi-ta-filters select', '1')
        ->click('.fi-ta-filters-actions-ctn button')
        ->assertDontSee('Draft post')
        ->assertSee('Live post')
        ->assertScript('new URL(window.location.href).searchParams.get("posts_filters[is_published][value]")', '1')
        ->assertScript('new URL(window.location.href).searchParams.has("filters[is_published][value]")', false)
        ->click('.fi-resource-relation-manager .fi-ta-header button:has-text("New post")')
        ->type('[id="mountedActionSchema0.title"]', 'Hello Browser')
        ->click('[id="mountedActionSchema0.title2"]')
        ->assertValue('[id="mountedActionSchema0.title2"]', 'hello-browser')
        ->assertNoJavaScriptErrors();

    $page->screenshot(filename: "inertia-relation-manager-tabs-{$panel}");
})->with(['react', 'vue']);
