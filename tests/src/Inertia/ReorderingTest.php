<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Inertia\Pages\ReorderingPage;
use Filament\Tests\Fixtures\Inertia\Resources\ReorderablePosts\Pages\ListReorderablePosts;
use Filament\Tests\Fixtures\Inertia\Resources\ReorderablePosts\ReorderablePostResource;
use Filament\Tests\Fixtures\Inertia\Resources\Users\RelationManagers\SortedPostsRelationManager;
use Filament\Tests\Fixtures\Inertia\Resources\Users\UserResource;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\BrowserPointer;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Route;
use Illuminate\Testing\TestResponse;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    ReorderingPage::$isReorderAuthorized = true;
    ReorderablePostResource::$isReorderAuthorized = true;
    ReorderablePostResource::$isReorderable = true;
    ListReorderablePosts::$overriddenReorders = [];
    SortedPostsRelationManager::$reorders = [];
    UserResource::$relationsUsing = null;
    UserResource::$forbiddenName = null;

    $this->actingAs(User::factory()->create());

    $this->posts = collect(['First', 'Second', 'Third'])->map(fn (string $title, int $index): Post => Post::factory()->create([
        'title' => $title,
        'sort' => $index + 1,
        'is_published' => true,
    ]));
});

afterEach(function (): void {
    UserResource::$relationsUsing = null;
    UserResource::$forbiddenName = null;
});

/**
 * Posts an order to a resource's reorder route, as the browser does (it also names the endpoint in the header, which
 * keeps Laravel's string trimming off).
 *
 * @param  array<mixed>  $body
 */
function reorderThroughRoute(string $url, array $body): TestResponse
{
    return test()->postJson($url, $body, [PageController::ENDPOINT_HEADER => 'reorder']);
}

/**
 * Posts an order to a page URL with the `reorder` endpoint header, the way in for tables without a resource.
 *
 * @param  array<mixed>  $body
 */
function reorderThroughHeader(string $url, array $body): TestResponse
{
    return test()->postJson($url, $body, [PageController::ENDPOINT_HEADER => 'reorder']);
}

/**
 * @return array<string>
 */
function postTitlesBySort(): array
{
    return Post::query()->where('is_published', true)->orderBy('sort')->pluck('title')->all();
}

it('registers the reorder route of a resource’s index table, relation managers and nothing else', function (): void {
    expect(route('filament.react.resources.reorderable-posts.reorder', absolute: false))->toBe('/react/reorderable-posts/reorder')
        ->and(route('filament.react.resources.users.edit.relation-managers.reorder', ['record' => 1, 'relationManager' => 'posts'], absolute: false))->toBe('/react/users/1/edit/relation-managers/posts/reorder')
        // A resource whose index page has no table, and a resource without relation managers on its record pages.
        ->and(Route::has('filament.react.resources.reports.reorder'))->toBeFalse()
        ->and(Route::has('filament.react.resources.posts.edit.relation-managers.reorder'))->toBeFalse()
        ->and(Route::has('filament.react.resources.posts.view.relation-managers.reorder'))->toBeFalse();

    $this->postJson('/react/reports/reorder', ['_order' => ['1']])->assertNotFound();
});

it('sends the reorder toggle, the route to post to, and every record with its reorder label while reordering', function (): void {
    $table = $this->get('/react/reorderable-posts')->assertOk()->viewData('page')['props']['table'];

    expect($table['reordering'])->toMatchArray(['isReordering' => false, 'indicator' => 'Drag and drop the records into order.'])
        ->and($table['reordering']['triggerAction']['name'])->toBe('reorderRecords')
        ->and($table['reorderUrl'])->toBe(url('/react/reorderable-posts/reorder'))
        ->and($table['queryString']['reordering'])->toBe('reordering')
        ->and($table['records'])->toHaveCount(2);

    $table = $this->get('/react/reorderable-posts?reordering=1')->assertOk()->viewData('page')['props']['table'];

    expect($table['reordering']['isReordering'])->toBeTrue()
        ->and($table['pagination'])->toBeNull()
        ->and(array_column($table['records'], 'reorderLabel'))->toBe(['First', 'Second', 'Third']);

    // A custom page's table has no route, and keeps the page's endpoint header.
    expect($this->get('/react/reordering')->viewData('page')['props']['table']['reorderUrl'])->toBeNull();
});

it('saves a new order through the route with the page’s `reorderTable()`, overrides included, and runs the hooks', function (): void {
    [$first, $second, $third] = $this->posts->map->getKey()->all();

    reorderThroughRoute('/react/reorderable-posts/reorder', ['_order' => [$third, $first, $second], '_dragged' => $third])
        ->assertOk()
        ->assertJsonPath('order', [(string) $third, (string) $first, (string) $second]);

    expect(postTitlesBySort())->toBe(['Third', 'First', 'Second'])
        ->and(ListReorderablePosts::$overriddenReorders)->toBe([[(string) $third, (string) $first, (string) $second]]);

    $this->get('/react/reorderable-posts')
        ->assertInertia(fn ($page) => $page->where('filament.notifications.0.title.html', "Reordered {$third},{$first},{$second}")->etc());

    // Without the header too (the route is the endpoint).
    $this->postJson('/react/reorderable-posts/reorder', ['_order' => [$first, $second, $third]])->assertOk();

    expect(postTitlesBySort())->toBe(['First', 'Second', 'Third']);
});

it('refuses an order naming a record the table query does not return', function (): void {
    [$first, $second, $third] = $this->posts->map->getKey()->all();

    $hidden = Post::factory()->create(['title' => 'Draft', 'sort' => 4, 'is_published' => false]);
    $other = Post::query()->max('id') + 100;

    reorderThroughRoute('/react/reorderable-posts/reorder', ['_order' => [$hidden->getKey(), $first, $second, $third]])->assertForbidden();
    reorderThroughRoute('/react/reorderable-posts/reorder', ['_order' => [$first, $other]])->assertForbidden();
    reorderThroughRoute('/react/reorderable-posts/reorder', ['_order' => [$second, $first], '_dragged' => $hidden->getKey()])->assertStatus(400);

    expect(postTitlesBySort())->toBe(['First', 'Second', 'Third'])
        ->and($hidden->refresh()->sort)->toBe(4)
        ->and(ListReorderablePosts::$overriddenReorders)->toBe([]);
});

it('refuses to reorder a table that is not reorderable, or not for this user', function (): void {
    [$first, $second] = $this->posts->map->getKey()->all();

    ReorderablePostResource::$isReorderAuthorized = false;

    reorderThroughRoute('/react/reorderable-posts/reorder', ['_order' => [$second, $first]])->assertForbidden();

    expect($this->get('/react/reorderable-posts')->viewData('page')['props']['table']['reordering'])->toBeNull();

    ReorderablePostResource::$isReorderAuthorized = true;
    ReorderablePostResource::$isReorderable = false;

    reorderThroughRoute('/react/reorderable-posts/reorder', ['_order' => [$second, $first]])->assertForbidden();

    // A resource table without `reorderable()`.
    reorderThroughRoute('/react/posts/reorder', ['_order' => [$second, $first]])->assertForbidden();

    expect(postTitlesBySort())->toBe(['First', 'Second', 'Third']);
});

it('refuses malformed orders and guests', function (): void {
    [$first, $second] = $this->posts->map->getKey()->all();

    reorderThroughRoute('/react/reorderable-posts/reorder', [])->assertStatus(400);
    reorderThroughRoute('/react/reorderable-posts/reorder', ['_order' => 'nope'])->assertStatus(400);
    reorderThroughRoute('/react/reorderable-posts/reorder', ['_order' => [$first, $first]])->assertStatus(400);
    reorderThroughRoute('/react/reorderable-posts/reorder', ['_order' => ['a' => $first]])->assertStatus(400);
    reorderThroughRoute('/react/reorderable-posts/reorder', ['_order' => [[$first]]])->assertStatus(400);

    auth()->logout();

    reorderThroughRoute('/react/reorderable-posts/reorder', ['_order' => [$second, $first]])->assertUnauthorized();

    expect(postTitlesBySort())->toBe(['First', 'Second', 'Third']);
});

it('refuses the endpoint header on a resource’s page, and keeps it for a table without a resource', function (): void {
    [$first, $second, $third] = $this->posts->map->getKey()->all();

    reorderThroughHeader('/react/reorderable-posts', ['_order' => [$second, $first]])->assertNotFound();

    expect(postTitlesBySort())->toBe(['First', 'Second', 'Third']);

    // A custom page's table: the header path, with its checks.
    reorderThroughHeader('/react/reordering', ['_order' => [$third, $first, $second], '_dragged' => $third])->assertOk();

    expect(postTitlesBySort())->toBe(['Third', 'First', 'Second']);

    ReorderingPage::$isReorderAuthorized = false;

    reorderThroughHeader('/react/reordering', ['_order' => [$first, $second, $third]])->assertForbidden();
    reorderThroughHeader('/react/reordering', ['_order' => [$second, $first], '_table' => ['relationManager' => 'missing']])->assertNotFound();

    // A table without `reorderable()` on a custom page.
    reorderThroughHeader('/react/columns', ['_order' => [$second, $first]])->assertForbidden();
});

it('reorders a relation manager’s records through its route under the owner record, which must be accessible', function (): void {
    UserResource::$relationsUsing = [SortedPostsRelationManager::class];

    $owner = User::factory()->create(['name' => 'Owner']);
    $posts = collect(['One', 'Two', 'Three'])->map(fn (string $title, int $index): Post => Post::factory()->create(['title' => $title, 'sort' => $index + 1, 'author_id' => $owner->getKey()]));
    [$one, $two, $three] = $posts->map->getKey()->all();

    $url = "/react/users/{$owner->getKey()}/edit/relation-managers/sorted-posts/reorder";

    $page = $this->get("/react/users/{$owner->getKey()}/edit")->assertOk()->viewData('page')['props']['page'];

    expect(json_encode($page))->toContain(json_encode(url($url)));

    reorderThroughRoute($url, ['_order' => [$three, $one, $two], '_dragged' => $three])->assertOk();

    expect(Post::query()->whereKey([$one, $two, $three])->orderBy('sort')->pluck('title')->all())->toBe(['Three', 'One', 'Two'])
        ->and(SortedPostsRelationManager::$reorders)->toBe([[(string) $three, (string) $one, (string) $two]]);

    // A post of another user is outside the relationship.
    reorderThroughRoute($url, ['_order' => [$this->posts[0]->getKey(), $one]])->assertForbidden();

    // An unknown relation manager, and a relation manager the page does not have.
    reorderThroughRoute("/react/users/{$owner->getKey()}/edit/relation-managers/missing/reorder", ['_order' => [$one, $two]])->assertNotFound();

    // An owner record the user may not edit: the page refuses it before any reordering.
    UserResource::$forbiddenName = 'Owner';

    reorderThroughRoute($url, ['_order' => [$one, $two, $three]])->assertForbidden();

    expect(SortedPostsRelationManager::$reorders)->toHaveCount(1);

    // The header path is refused for a resource's relation manager.
    UserResource::$forbiddenName = null;

    reorderThroughHeader("/react/users/{$owner->getKey()}/edit", ['_order' => [$one, $two, $three], '_table' => ['relationManager' => 'sorted-posts']])->assertNotFound();
});

it('reorders a row by dragging it and with the keyboard, and keeps the order after a reload, in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $page = visit("/{$panel}/reorderable-posts")
        ->assertSee('First')
        ->assertDontSee('Third')
        ->click('.fi-ta-header-toolbar .fi-icon-btn')
        ->assertQueryStringHas('reordering', '1')
        ->assertSee('Drag and drop the records into order.')
        ->assertSee('Third')
        ->assertPresent('tbody.fi-ta-records tr[data-sortable-item] .fi-ta-reorder-handle[aria-roledescription]');

    BrowserPointer::drag($page, 'tbody.fi-ta-records tr:nth-child(3)', 'tbody.fi-ta-records tr:nth-child(1)', offsetY: -10);

    $page->assertSee('Reordered')
        ->assertSeeIn('tbody.fi-ta-records tr:nth-child(1) .fi-ta-text', 'Third');

    expect(postTitlesBySort())->toBe(['Third', 'First', 'Second'])
        ->and(ListReorderablePosts::$overriddenReorders)->toHaveCount(1);

    $page->screenshot(filename: $panel === 'react' ? 'inertia-reordering' : 'inertia-vue-reordering');

    // The keyboard picks a record up from its handle, moves it with the arrow keys and drops it.
    $page->navigate("/{$panel}/reorderable-posts?reordering=1")
        ->assertSeeIn('tbody.fi-ta-records tr:nth-child(1) .fi-ta-text', 'Third')
        ->assertMissing('[data-table-reorder-direction]')
        ->assertPresent('.fi-ta-reorder-handle[aria-roledescription]');

    // dnd-kit measures the items once a record is picked up, so the arrow keys wait for that, as a person does.
    $page->keys('tbody.fi-ta-records tr:nth-child(3) .fi-ta-reorder-handle', ['Space'])
        ->wait(0.5)
        ->keys('tbody.fi-ta-records tr:nth-child(3) .fi-ta-reorder-handle', ['ArrowUp'])
        ->wait(0.5)
        ->keys('tbody.fi-ta-records tr:nth-child(3) .fi-ta-reorder-handle', ['Space'])
        ->assertSeeIn('tbody.fi-ta-records tr:nth-child(2) .fi-ta-text', 'Second');

    expect(postTitlesBySort())->toBe(['Third', 'Second', 'First']);

    $page->navigate("/{$panel}/reorderable-posts?reordering=1")
        ->assertSeeIn('tbody.fi-ta-records tr:nth-child(1) .fi-ta-text', 'Third')
        ->assertSeeIn('tbody.fi-ta-records tr:nth-child(3) .fi-ta-text', 'First')
        ->click('.fi-ta-header-toolbar .fi-icon-btn')
        ->assertQueryStringMissing('reordering')
        ->assertDontSee('Drag and drop the records into order.')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue'])->group('browser');
