<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

function postTableAction(string $url, array $data): TestResponse
{
    return test()->post($url, [
        '_state' => [],
        ...$data,
    ], [PageController::ENDPOINT_HEADER => 'action']);
}

/**
 * @return array<string>
 */
function tableRecordKeys(TestResponse $response): array
{
    return collect($response->inertiaProps('table.records'))->pluck('key')->all();
}

it('sends the table as its own prop, with its columns, cells, actions, filters and pagination', function (): void {
    $post = Post::factory()->create([
        'title' => 'Hello world',
        'string_backed_enum' => 'one',
        'is_published' => true,
        'published_at' => '2026-01-02 03:04:05',
    ]);

    $this->get('/react/posts')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.content.components.1.type', 'Filament\\Schemas\\Components\\EmbeddedTable')
            ->where('table.columns', fn ($columns): bool => collect($columns)->pluck('name')->all() === ['title', 'string_backed_enum', 'published_at', 'is_published'])
            ->where('table.columns.0.isSortable', true)
            ->where('table.columns.0.nextSort', 'title:asc')
            ->where('table.columns.1.isSortable', false)
            ->where('table.records.0.key', (string) $post->getKey())
            ->where('table.records.0.cells.0.html', fn (string $html): bool => str_contains($html, 'Hello world'))
            ->where('table.records.0.cells.0.url', "http://localhost/react/posts/{$post->getKey()}/edit")
            ->where('table.records.0.cells.1.html', fn (string $html): bool => str_contains($html, 'fi-badge') && str_contains($html, 'one'))
            ->where('table.records.0.cells.2.html', fn (string $html): bool => str_contains($html, 'Jan 2, 2026 03:04:05'))
            ->where('table.records.0.cells.3.html', fn (string $html): bool => str_contains($html, 'fi-ta-icon') && str_contains($html, 'fi-color-success'))
            ->where('table.records.0.actions', fn ($actions): bool => collect($actions)->pluck('name')->all() === ['edit', 'delete'])
            ->where('table.records.0.actions.1.mount.context', ['recordKey' => (string) $post->getKey(), 'table' => true])
            ->where('table.bulkActions.0.name', 'delete')
            ->where('table.bulkActions.0.mount.context', ['table' => true, 'bulk' => true])
            ->where('table.selection.isEnabled', true)
            ->where('table.filters.statePath', 'tableDeferredFilters')
            ->where('table.filters.schema.components.0.schemas.default.components.0.statePath', 'tableDeferredFilters.string_backed_enum.value')
            ->where('table.pagination.overview', 'Showing 1 result')
            ->where('table.search.isSearchable', true)
            ->etc());
});

it('reads search, sort, filters, page and records per page from the query string', function (): void {
    foreach (['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot'] as $index => $title) {
        Post::factory()->create(['title' => $title, 'string_backed_enum' => ($index % 2) ? 'two' : 'one']);
    }

    $titles = fn (TestResponse $response): array => collect($response->inertiaProps('table.records'))
        ->map(fn (array $record): string => strip_tags($record['cells'][0]['html']))
        ->map(fn (string $title): string => trim($title))
        ->all();

    expect($titles($this->get('/react/posts?search=rav')))->toBe(['Bravo']);

    $response = $this->get('/react/posts?sort=title:desc');
    expect($titles($response))->toBe(['Foxtrot', 'Echo', 'Delta', 'Charlie', 'Bravo', 'Alpha']);
    expect($response->inertiaProps('table.columns.0.sortDirection'))->toBe('desc');
    expect($response->inertiaProps('table.columns.0.nextSort'))->toBeNull();

    $response = $this->get('/react/posts?filters[string_backed_enum][value]=two&sort=title:asc');
    expect($titles($response))->toBe(['Bravo', 'Delta', 'Foxtrot']);
    expect($response->inertiaProps('table.filters.activeCount'))->toBe(1);
    expect($response->inertiaProps('table.filters.state'))->toBe(['string_backed_enum' => ['value' => 'two']]);

    $response = $this->get('/react/posts?perPage=5&page=2&sort=title:asc');
    expect($titles($response))->toBe(['Foxtrot']);
    expect($response->inertiaProps('table.pagination.currentPage'))->toBe(2);
    expect($response->inertiaProps('table.pagination.perPage'))->toBe(5);
});

it('ignores query string values of the wrong type', function (): void {
    Post::factory()->count(2)->create();

    $this->get('/react/posts?search[]=a&sort[]=b&perPage=many&filters=nope&page[]=1')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->has('table.records', 2)
            ->etc());
});

it('sends only the table when the browser reloads it', function (): void {
    Post::factory()->create(['title' => 'Only me']);

    $this->get('/react/posts?search=Only', [
        'X-Inertia' => 'true',
        'X-Inertia-Partial-Component' => 'filament-panels::pages.page',
        'X-Inertia-Partial-Data' => 'table,filament,errors',
    ])
        ->assertOk()
        ->assertJsonPath('props.table.search.value', 'Only')
        ->assertJsonCount(1, 'props.table.records')
        ->assertJsonMissingPath('props.page');
});

it('shows the empty state when no records match', function (): void {
    $this->get('/react/posts?search=nothing')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('table.records', [])
            ->where('table.emptyState.heading', 'No posts')
            ->where('table.pagination', null)
            ->etc());
});

it('deletes a record through the confirmation modal of its record action', function (): void {
    $post = Post::factory()->create();
    $mount = ['name' => 'delete', 'context' => ['recordKey' => (string) $post->getKey(), 'table' => true]];

    postTableAction('/react/posts', ['_operation' => 'mount', '_action' => $mount])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.modals.0.name', 'delete')
            ->where('actions.modals.0.isAlert', true)
            ->etc());

    $this->assertNotSoftDeleted($post);

    postTableAction('/react/posts', ['_operation' => 'call', '_mountedActions' => [$mount]])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('table.records', [])
            ->etc());

    $this->assertSoftDeleted($post);
});

it('cannot run a record action on a record the table query does not return', function (): void {
    $shown = Post::factory()->create(['string_backed_enum' => 'one']);
    $hidden = Post::factory()->create(['string_backed_enum' => 'two']);
    $mount = ['name' => 'delete', 'context' => ['recordKey' => (string) $hidden->getKey(), 'table' => true]];

    postTableAction('/react/posts?filters[string_backed_enum][value]=one', ['_operation' => 'call', '_mountedActions' => [$mount]])
        ->assertOk();

    $this->assertNotSoftDeleted($hidden);
    $this->assertNotSoftDeleted($shown);
});

it('runs a bulk action on the selected records that the table query returns', function (): void {
    $first = Post::factory()->create(['title' => 'Keep searching one']);
    $second = Post::factory()->create(['title' => 'Keep searching two']);
    $unselected = Post::factory()->create(['title' => 'Keep searching three']);
    $outsideQuery = Post::factory()->create(['title' => 'Elsewhere']);

    $mount = ['name' => 'delete', 'context' => ['table' => true, 'bulk' => true]];
    $selected = [(string) $first->getKey(), (string) $second->getKey(), (string) $outsideQuery->getKey()];

    postTableAction('/react/posts?search=Keep', [
        '_operation' => 'mount',
        '_action' => $mount,
        '_selectedTableRecords' => $selected,
    ])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.modals.0.name', 'delete')
            ->etc());

    $response = postTableAction('/react/posts?search=Keep', [
        '_operation' => 'call',
        '_mountedActions' => [$mount],
        '_selectedTableRecords' => $selected,
    ])->assertOk();

    expect(tableRecordKeys($response))->toBe([(string) $unselected->getKey()]);

    $this->assertSoftDeleted($first);
    $this->assertSoftDeleted($second);
    $this->assertNotSoftDeleted($unselected);
    $this->assertNotSoftDeleted($outsideQuery);
});

it('searches, sorts, filters, paginates, selects and deletes in the browser', function (): void {
    Artisan::call('filament:assets');

    foreach (['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Juliett', 'Kilo', 'Lima'] as $index => $title) {
        Post::factory()->create([
            'title' => $title,
            'string_backed_enum' => ($index < 3) ? 'two' : 'one',
            'published_at' => now(),
        ]);
    }

    $closeNotification = '.fi-no-notification-close-btn';

    $page = visit('/react/posts?sort=title:asc');

    $page
        ->assertSee('Alpha')
        ->assertSee('Showing 1 to 10 of 12 results')
        ->assertDontSee('Kilo')
        ->screenshot(filename: 'inertia-table-list')
        ->click('[aria-label="Go to page 2"]')
        ->assertSee('Kilo')
        ->assertDontSee('Alpha')
        ->assertQueryStringHas('page', '2')
        ->click('.fi-ta-header-cell-title .fi-ta-header-cell-sort-btn')
        ->assertSee('Lima')
        ->assertQueryStringHas('sort', 'title:desc')
        ->assertQueryStringMissing('page')
        ->type('.fi-ta-search-field input', 'har')
        ->assertSee('Showing 1 result')
        ->assertSee('Charlie')
        ->assertQueryStringHas('search', 'har')
        ->clear('.fi-ta-search-field input')
        ->assertSee('Showing 1 to 10 of 12 results')
        ->click('.fi-ta-filters-dropdown .fi-icon-btn')
        ->select('[id="tableFiltersForm.string_backed_enum.value"]', 'two')
        ->click('Apply filters')
        ->assertSee('Showing 1 to 3 of 3 results')
        ->assertDontSee('Lima')
        ->assertScript('new URL(window.location.href).searchParams.get("filters[string_backed_enum][value]")', 'two')
        ->click('.fi-ta-row:nth-child(1) .fi-ta-record-checkbox')
        ->click('.fi-ta-row:nth-child(2) .fi-ta-record-checkbox')
        ->assertSee('2 records selected')
        ->click('Delete selected')
        ->assertSee('Are you sure you would like to do this?')
        ->click('.fi-modal-footer-actions button[type="submit"]')
        ->assertSee('Deleted')
        ->assertSee('Showing 1 result')
        ->assertDontSee('2 records selected')
        ->click($closeNotification)
        ->click('.fi-ta-row:nth-child(1) .fi-ta-actions button')
        ->assertSee('Are you sure you would like to do this?')
        ->click('.fi-modal-footer-actions button[type="submit"]')
        ->assertSee('No posts')
        ->assertNoJavaScriptErrors();

    expect(Post::query()->count())->toBe(9);
});
