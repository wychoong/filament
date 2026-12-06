<?php

use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\Exceptions\ViewNotAvailableException;
use Filament\Tables\Columns\ColorColumn;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tests\Fixtures\Inertia\Columns\HtmlRecordingIconColumn;
use Filament\Tests\Fixtures\Inertia\Columns\HtmlRecordingTextColumn;
use Filament\Tests\Fixtures\Inertia\Columns\HtmlRenderingRecorder;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\ActionRequests;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Contracts\View\View as ViewContract;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\View;
use Illuminate\Testing\Fluent\AssertableJson;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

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
        'content' => 'Not shown in the table',
        'string_backed_enum' => 'one',
        'is_published' => true,
        'published_at' => '2026-01-02 03:04:05',
    ]);

    $response = $this->get('/react/posts')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.content.components.1.type', 'Filament\\Schemas\\Components\\EmbeddedTable')
            ->where('table.columns', fn ($columns): bool => collect($columns)->pluck('name')->all() === ['title', 'string_backed_enum', 'published_at', 'is_published'])
            ->where('table.columns', fn ($columns): bool => collect($columns)->pluck('type')->all() === [TextColumn::class, TextColumn::class, TextColumn::class, IconColumn::class])
            ->where('table.columns.0.kind', 'column')
            ->where('table.columns.0.label', 'Title')
            ->where('table.columns.0.isSortable', true)
            ->where('table.columns.0.isSearchable', true)
            ->where('table.columns.0.nextSort', 'title:asc')
            ->where('table.columns.0.attributes.class', 'fi-ta-header-cell fi-ta-header-cell-title')
            ->where('table.columns.1.isSortable', false)
            ->where('table.records.0.key', (string) $post->getKey())
            ->where('table.records.0.cells.0.props.items.0.text', 'Hello world')
            ->where('table.records.0.cells.0.url', "http://localhost/react/posts/{$post->getKey()}/edit")
            ->where('table.records.0.cells.0.class', 'fi-ta-cell fi-ta-cell-title')
            ->where('table.records.0.cells.1.props.attributes.class', fn (string $class): bool => str_contains($class, 'fi-ta-text-has-badges'))
            ->where('table.records.0.cells.1.props.items.0.content.class', fn (string $class): bool => str_contains($class, 'fi-badge') && str_contains($class, 'fi-color-primary'))
            ->where('table.records.0.cells.1.props.items.0.text', 'one')
            ->where('table.records.0.cells.2.props.items.0.text', 'Jan 2, 2026 03:04:05')
            ->where('table.records.0.cells.2.props.items.0.tooltip', 'Copy the date')
            ->where('table.records.0.cells.2.props.items.0.copyable.state', 'Jan 2, 2026 03:04:05')
            ->where('table.records.0.cells.2.props.items.0.copyable.message', 'Copied the date')
            ->where('table.records.0.cells.3.props.attributes.class', 'fi-ta-icon')
            ->where('table.records.0.cells.3.props.items.0.attributes.class', fn (string $class): bool => str_contains($class, 'fi-color-success'))
            ->where('table.records.0.cells.3.props.items.0.tooltip', 'Published')
            ->where('table.records.0.cells.3.props.items.0.icon', fn (string $icon): bool => filled($icon))
            ->where('table.records.0.actions', fn ($actions): bool => collect($actions)->pluck('name')->all() === ['edit', 'delete'])
            ->where('table.records.0.actions.1.mount.context', ['recordKey' => (string) $post->getKey(), 'table' => true])
            ->where('table.bulkActions.0.name', 'delete')
            ->where('table.bulkActions.0.mount.context', ['table' => true, 'bulk' => true])
            ->where('table.selection.isEnabled', true)
            ->where('table.filters.statePath', 'tableDeferredFilters')
            ->where('table.filters.schema.components.0.schemas.default.components.0.statePath', 'tableDeferredFilters.string_backed_enum.value')
            ->where('table.pagination.overview', 'Showing 1 result')
            ->where('table.pagination.pages', [['label' => '1', 'page' => 1, 'isActive' => true, 'ariaLabel' => 'Go to page 1']])
            ->where('table.search.isSearchable', true)
            ->etc());

    $icon = $response->inertiaProps('table.records.0.cells.3.props.items.0.icon');

    expect($response->inertiaProps("table.icons.{$icon}.type"))->toBe('svg')
        ->and(json_encode($response->inertiaProps('table.records')))->not->toContain('Not shown in the table')
        ->and(collect($response->inertiaProps('table.records.0.cells'))->every(fn (array $cell): bool => ! array_key_exists('html', $cell)))->toBeTrue();
});

it('renders no Blade view and no column HTML for the table', function (): void {
    app()->bind(TextColumn::class, HtmlRecordingTextColumn::class);
    app()->bind(IconColumn::class, HtmlRecordingIconColumn::class);
    HtmlRenderingRecorder::flush();

    Post::factory()->count(3)->create(['published_at' => now()]);

    $views = [];
    View::creator('*', function (ViewContract $view) use (&$views): void {
        $views[] = $view->name();
    });

    $this->get('/react/posts?sort=title:asc', ['X-Inertia' => 'true'])
        ->assertOk()
        ->assertJsonCount(3, 'props.table.records')
        ->assertJsonPath('props.table.columns.0.type', TextColumn::class);

    $this->get('/react/posts?page=1', [
        'X-Inertia' => 'true',
        'X-Inertia-Partial-Component' => 'filament-panels::pages.page',
        'X-Inertia-Partial-Data' => 'table,filament,errors',
    ])
        ->assertOk()
        ->assertJsonCount(3, 'props.table.records');

    expect($views)->toBe([])
        ->and(HtmlRenderingRecorder::$renderedColumns)->toBe([]);

    // The table's columns were the recording subclasses, so a cell rendered with `toHtml()` would have been recorded.
    expect(TextColumn::make('title'))->toBeInstanceOf(HtmlRecordingTextColumn::class)
        ->and(IconColumn::make('is_published'))->toBeInstanceOf(HtmlRecordingIconColumn::class);
});

it('throws in tests for a column type the React front end does not register', function (): void {
    Post::factory()->create();

    $this->withoutExceptionHandling();

    expect(fn () => $this->get('/react/columns'))
        ->toThrow(ViewNotAvailableException::class, '[fixtures.custom-column]');
});

it('sends the type of every column, and the cell data of text, icon, image and colour columns', function (): void {
    ComponentRegistry::checkViews(false);

    $post = Post::factory()->create([
        'title' => 'Columns',
        'content' => 'One two three four',
        'rating' => 9,
        'tags' => ['news', 'tech'],
        'is_published' => true,
    ]);

    $response = $this->get('/react/columns')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('table.columns', fn ($columns): bool => collect($columns)->pluck('type')->all() === [
                TextColumn::class,
                TextColumn::class,
                TextColumn::class,
                IconColumn::class,
                ImageColumn::class,
                ImageColumn::class,
                ColorColumn::class,
                'fixtures.custom-column',
            ])
            ->where('table.records.0.cells.0.props.descriptionBelow', 'Rated 9')
            ->where('table.records.0.cells.1.props.items.0.text', 'One two...')
            ->where('table.records.0.cells.1.url', "https://example.com/posts/{$post->getKey()}")
            ->where('table.records.0.cells.1.shouldOpenUrlInNewTab', true)
            ->where('table.records.0.cells.1.hasColumnUrl', true)
            ->where('table.records.0.cells.2.props.items.0.text', '9')
            ->where('table.records.0.cells.2.props.attributes.class', fn (string $class): bool => str_contains($class, 'fi-numeric'))
            ->where('table.records.0.cells.2.url', null)
            ->where('table.records.0.cells.2.action', ['name' => 'feature', 'arguments' => [], 'context' => ['table' => true, 'recordKey' => (string) $post->getKey()]])
            // A stacked, circular image column limited to two images, with the remaining count.
            ->where('table.records.0.cells.4.props.attributes.class', fn (string $class): bool => str_contains($class, 'fi-ta-image') && str_contains($class, 'fi-circular') && str_contains($class, 'fi-stacked') && str_contains($class, 'fi-ta-image-overlap-2'))
            ->where('table.records.0.cells.4.props.items', fn ($items): bool => collect($items)->pluck('src')->all() === [
                "https://example.com/{$post->getKey()}/one.png",
                "https://example.com/{$post->getKey()}/two.png",
            ])
            ->where('table.records.0.cells.4.props.items.0.attributes.style', 'height: 2rem; width: 2rem;')
            ->where('table.records.0.cells.4.props.remaining.text', '+1')
            ->where('table.records.0.cells.4.props.remaining.attributes.class', 'fi-ta-image-limited-remaining-text')
            // An empty image column with a default image.
            ->where('table.records.0.cells.5.props.isEmpty', false)
            ->where('table.records.0.cells.5.props.items.0.src', 'https://example.com/default.png')
            // A copyable colour swatch, with only the sanitised colour applied.
            ->where('table.records.0.cells.6.props.items.0.color', '#ff0000')
            ->where('table.records.0.cells.6.props.items.0.attributes.style', 'background-color: #ff0000;')
            ->where('table.records.0.cells.6.props.items.0.attributes.class', 'fi-ta-color-item fi-copyable')
            ->where('table.records.0.cells.6.props.items.0.copyable.state', '#ff0000')
            ->where('table.records.0.cells.6.props.items.0.copyable.message', 'Copied the colour')
            ->etc());

    // A column with its own view (an application's component) gets the record's state.
    expect($response->inertiaProps('table.records.0.cells.7.props'))->toBe(['state' => null]);
});

it('sends no colour for an unsafe colour value', function (): void {
    ComponentRegistry::checkViews(false);

    Post::factory()->create(['rating' => 1]);

    $this->get('/react/columns')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('table.records.0.cells.6.props.items.0.color', null)
            ->where('table.records.0.cells.6.props.items.0.attributes.style', null)
            ->etc());
});

it('sends column groups, the column manager, summaries and record groups', function (): void {
    ComponentRegistry::checkViews(false);

    Post::factory()->create(['title' => 'One', 'rating' => 2, 'title2' => 'two']);
    Post::factory()->create(['title' => 'Two', 'rating' => 5, 'title2' => 'two']);
    Post::factory()->create(['title' => 'Three', 'rating' => 7, 'title2' => 'one']);

    $this->get('/react/columns?group=title2:desc')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            // `tags` is toggled hidden by default, so the group spans one column.
            ->where('table.columns', fn ($columns): bool => ! collect($columns)->pluck('name')->contains('tags'))
            ->where('table.columnGroups', fn ($cells): bool => collect($cells)->pluck('colspan')->all() === [1, 1, 1, 1, 1, 1, 1, 1])
            ->where('table.columnGroups.2.label', 'Details')
            ->where('table.columnGroups.2.class', 'fi-ta-header-group-cell')
            ->where('table.columnManager.state.2.type', 'group')
            ->where('table.columnManager.state.2.columns.1.name', 'tags')
            ->where('table.columnManager.state.2.columns.1.isToggled', false)
            ->where('table.columnManager.hasToggleableColumns', true)
            ->where('table.grouping.group', 'title2')
            ->where('table.grouping.direction', 'desc')
            ->where('table.grouping.isCollapsible', true)
            ->where('table.grouping.isSettingsVisible', true)
            ->where('table.grouping.isInDropdownOnDesktop', false)
            ->where('table.grouping.options.0', ['value' => 'title2', 'label' => 'Kind'])
            ->where('table.queryString.group', 'group')
            ->where('table.records.0.groupHeader.label', 'Kind')
            ->where('table.records.0.groupHeader.title', 'two')
            ->where('table.records.0.groupHeader.isCollapsible', true)
            ->where('table.records.1.groupHeader', null)
            ->where('table.records.2.groupHeader.title', 'one')
            ->where('table.records.2.groupSummaryBefore.cells.0.heading', fn (string $heading): bool => str_contains($heading, 'summary'))
            ->where('table.records.2.groupSummaryBefore.cells.1.summarizers.0.value', '7')
            ->where('table.summaryRows', fn ($rows): bool => count($rows) === 2)
            ->where('table.summaryRows.1.cells.0.heading', 'Summary')
            ->where('table.summaryRows.1.cells.0.colspan', 2)
            ->where('table.summaryRows.1.cells.1.summarizers.0', [
                'type' => 'text',
                'attributes' => ['class' => 'fi-ta-text-summary', 'style' => null],
                'label' => 'Total',
                'labelClass' => 'fi-ta-text-summary-label',
                'value' => '14',
            ])
            ->where('table.summaryRows.1.cells.1.summarizers.1.type', 'range')
            ->where('table.summaryRows.1.cells.1.summarizers.1.from', '2')
            ->where('table.summaryRows.1.cells.1.summarizers.1.to', '7')
            ->etc());
});

it('shows a toggleable column after the column manager turns it on, and keeps it in the session', function (): void {
    ComponentRegistry::checkViews(false);

    Post::factory()->create(['tags' => ['news']]);

    $state = $this->get('/react/columns')->inertiaProps('table.columnManager.state');
    $state[2]['columns'][1]['isToggled'] = true;
    // A column that is not toggleable cannot be hidden, whatever the browser sends.
    $state[0]['isToggled'] = false;

    $this->postJson('/react/columns', ['_columns' => $state], ['X-Filament-Endpoint' => 'column-manager'])
        ->assertOk();

    $this->get('/react/columns')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('table.columns', fn ($columns): bool => collect($columns)->pluck('name')->contains('tags') && collect($columns)->pluck('name')->contains('title'))
            ->etc());

    $this->postJson('/react/columns', ['_reset' => true], ['X-Filament-Endpoint' => 'column-manager'])
        ->assertOk();

    $this->get('/react/columns')
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('table.columns', fn ($columns): bool => ! collect($columns)->pluck('name')->contains('tags'))
            ->etc());

    $this->postJson('/react/columns', ['_columns' => 'nothing'], ['X-Filament-Endpoint' => 'column-manager'])
        ->assertStatus(400);
});

it('mounts the action of a column from its cell', function (): void {
    ComponentRegistry::checkViews(false);

    $post = Post::factory()->create(['title' => 'Plain']);
    $mount = ['name' => 'feature', 'context' => ['table' => true, 'recordKey' => (string) $post->getKey()]];

    ActionRequests::open('/react/columns', $mount)
        ->assertOk()
        ->assertJson(fn (AssertableJson $page) => $page
            ->where('props.actions.modals.0.name', 'feature')
            ->etc());

    ActionRequests::run('/react/columns', $mount)
        ->assertOk();

    expect($post->refresh()->title)->toBe('Featured: Plain');
});

it('reads search, sort, filters, page and records per page from the query string', function (): void {
    foreach (['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot'] as $index => $title) {
        Post::factory()->create(['title' => $title, 'string_backed_enum' => ($index % 2) ? 'two' : 'one']);
    }

    $titles = fn (TestResponse $response): array => collect($response->inertiaProps('table.records'))
        ->map(fn (array $record): string => $record['cells'][0]['props']['items'][0]['text'])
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

    ActionRequests::open('/react/posts', $mount)
        ->assertOk()
        ->assertJson(fn (AssertableJson $page) => $page
            ->where('props.actions.modals.0.name', 'delete')
            ->where('props.actions.modals.0.isAlert', true)
            ->etc());

    $this->assertNotSoftDeleted($post);

    ActionRequests::run('/react/posts', $mount)
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('table.records', [])
            ->etc());

    $this->assertSoftDeleted($post);
});

it('cannot run a record action on a record the table query does not return', function (): void {
    $shown = Post::factory()->create(['title2' => 'one']);
    $hidden = Post::factory()->create(['title2' => 'two']);
    $mount = ['name' => 'delete', 'context' => ['recordKey' => (string) $hidden->getKey(), 'table' => true]];

    ActionRequests::run('/react/posts?filters[string_backed_enum][value]=one', $mount)
        ->assertOk();

    $this->assertNotSoftDeleted($hidden);
    $this->assertNotSoftDeleted($shown);
});

it('opens a record action from Filament\'s table action query parameters, only for a record the table query returns', function (): void {
    $shown = Post::factory()->create(['title2' => 'one']);
    $hidden = Post::factory()->create(['title2' => 'two']);

    $this->get("/react/posts?tableAction=delete&tableActionRecord={$shown->getKey()}")
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.mountedActions.0.name', 'delete')
            ->where('actions.mountedActions.0.context', ['table' => true, 'recordKey' => (string) $shown->getKey()])
            ->where('actions.modals.0.name', 'delete')
            ->etc());

    $this->get("/react/posts?filters[string_backed_enum][value]=one&tableAction=delete&tableActionRecord={$hidden->getKey()}")
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.mountedActions', [])
            ->etc());

    $this->assertNotSoftDeleted($shown);
    $this->assertNotSoftDeleted($hidden);
});

it('refuses to open a record action for a record the table query does not return, or with a tampered context', function (): void {
    $hidden = Post::factory()->create(['title2' => 'two']);

    ActionRequests::open('/react/posts?filters[string_backed_enum][value]=one', ['name' => 'delete', 'context' => ['table' => true, 'recordKey' => (string) $hidden->getKey()]])
        ->assertOk()
        ->assertJsonPath('props.actions.mountedActions', [])
        ->assertJsonPath('props.actions.shouldRun', false);

    // Without the table context, `delete` is looked up among the page's own actions, which have none.
    ActionRequests::run('/react/posts', ['name' => 'delete', 'context' => ['recordKey' => (string) $hidden->getKey()]])
        ->assertOk();

    // A bulk action is not a record action.
    ActionRequests::run('/react/posts', ['name' => 'delete', 'context' => ['table' => true, 'bulk' => true, 'recordKey' => (string) $hidden->getKey()]])
        ->assertOk();

    $this->assertNotSoftDeleted($hidden);
});

it('runs a bulk action on the selected records that the table query returns', function (): void {
    $first = Post::factory()->create(['title' => 'Keep searching one']);
    $second = Post::factory()->create(['title' => 'Keep searching two']);
    $unselected = Post::factory()->create(['title' => 'Keep searching three']);
    $outsideQuery = Post::factory()->create(['title' => 'Elsewhere']);

    $mount = ['name' => 'delete', 'context' => ['table' => true, 'bulk' => true]];
    $selected = [(string) $first->getKey(), (string) $second->getKey(), (string) $outsideQuery->getKey()];

    ActionRequests::open('/react/posts?search=Keep', $mount, ['_selectedTableRecords' => $selected])
        ->assertOk()
        ->assertJson(fn (AssertableJson $page) => $page
            ->where('props.actions.modals.0.name', 'delete')
            ->etc());

    $response = ActionRequests::run('/react/posts?search=Keep', $mount, ['_selectedTableRecords' => $selected])->assertOk();

    expect(tableRecordKeys($response))->toBe([(string) $unselected->getKey()]);

    $this->assertSoftDeleted($first);
    $this->assertSoftDeleted($second);
    $this->assertNotSoftDeleted($unselected);
    $this->assertNotSoftDeleted($outsideQuery);
});

it('searches, sorts, filters, paginates, selects and deletes in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    foreach (['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Juliett', 'Kilo', 'Lima'] as $index => $title) {
        Post::factory()->create([
            'title' => $title,
            'string_backed_enum' => ($index < 3) ? 'two' : 'one',
            'published_at' => now(),
        ]);
    }

    $closeNotification = '.fi-no-notification-close-btn';

    $page = visit("/{$panel}/posts?sort=title:asc");

    $page
        ->assertSee('Alpha')
        ->assertSee('Showing 1 to 10 of 12 results')
        ->assertDontSee('Kilo')
        ->screenshot(filename: "inertia-{$panel}-table-list")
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
})->with(['react', 'vue']);

it('searches, sorts, filters, paginates and selects in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    foreach (['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Juliett', 'Kilo', 'Lima'] as $index => $title) {
        Post::factory()->create([
            'title' => $title,
            'string_backed_enum' => ($index < 3) ? 'two' : 'one',
            'published_at' => now(),
        ]);
    }

    visit("/{$panel}/posts?sort=title:asc")
        ->assertSee('Alpha')
        ->assertSee('Showing 1 to 10 of 12 results')
        ->assertDontSee('Kilo')
        ->screenshot(filename: "inertia-{$panel}-table-list")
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
        ->assertPresent('.fi-ta-header-toolbar button:has-text("Delete selected")')
        ->click('.fi-ta-selection-indicator button')
        ->assertDontSee('2 records selected')
        ->assertAttributeContains('.fi-ta-row:nth-child(1) .fi-ta-cell-title a', 'href', "/{$panel}/posts/")
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);

it('renders badges, formatted dates, icon columns and copyable cells from data in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    Post::factory()->create([
        'title' => 'Alpha',
        'string_backed_enum' => 'two',
        'published_at' => '2026-01-02 03:04:05',
        'is_published' => true,
    ]);

    $page = visit("/{$panel}/posts");

    $page
        ->assertSeeIn('.fi-ta-cell-string-backed-enum .fi-badge', 'two')
        ->assertSeeIn('.fi-ta-cell-published-at', 'Jan 2, 2026 03:04:05')
        ->assertPresent('.fi-ta-cell-is-published .fi-ta-icon svg.fi-icon.fi-color-success')
        ->assertSeeIn('.fi-ta-cell-is-published .fi-sr-only', 'Published')
        ->hover('.fi-ta-cell-is-published .fi-icon')
        ->assertSeeIn('.fi-tooltip', 'Published')
        ->click('.fi-ta-cell-published-at .fi-copyable')
        ->assertSeeIn('.fi-tooltip', 'Copied the date')
        ->assertPathIs("/{$panel}/posts")
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);

it('renders image and colour cells, column groups, summaries, groups and the column manager in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    // The page's `fixtures.custom-column` is a custom view with no component on purpose (it shows the placeholder).
    ComponentRegistry::checkViews(false);
    $this->beforeApplicationDestroyed(fn () => ComponentRegistry::checkViews(null));

    Post::factory()->create(['title' => 'Alpha', 'rating' => 2, 'title2' => 'two', 'tags' => ['news']]);
    Post::factory()->create(['title' => 'Bravo', 'rating' => 7, 'title2' => 'one', 'tags' => ['tech']]);

    $page = visit("/{$panel}/columns");

    $page
        ->assertPresent('.fi-ta-cell-images .fi-ta-image.fi-circular.fi-stacked img')
        ->assertSeeIn('.fi-ta-row:nth-child(1) .fi-ta-cell-images .fi-ta-image-limited-remaining-text', '+1')
        ->assertAttribute('.fi-ta-row:nth-child(1) .fi-ta-cell-image img', 'src', 'https://example.com/default.png')
        ->assertPresent('.fi-ta-cell-color .fi-ta-color-item.fi-copyable')
        ->assertSeeIn('.fi-ta-header-group-cell', 'Details')
        ->assertSeeIn('.fi-ta-summary-row', 'Summary')
        ->assertSeeIn('.fi-ta-summary-row', 'Total')
        ->assertSeeIn('.fi-ta-summary-row', '9')
        ->assertDontSee('tech')
        ->click('.fi-ta-col-manager-dropdown .fi-dropdown-trigger button')
        ->assertSee('Tags')
        ->click('.fi-ta-col-manager-label:has-text("Tags") input')
        ->click('.fi-ta-col-manager-dropdown .fi-dropdown-panel .fi-btn')
        ->assertSee('tech')
        ->screenshot(filename: "inertia-{$panel}-table-columns")
        ->select('.fi-ta-grouping-settings-fields select', 'title2')
        ->assertSeeIn('.fi-ta-group-header', 'Kind: one')
        ->assertScript('new URL(window.location.href).searchParams.get("group")', 'title2:asc')
        ->click('.fi-ta-group-header:has-text("Kind: one")')
        ->assertPresent('.fi-ta-group-header.fi-collapsed')
        ->assertPresent('.fi-ta-row.fi-collapsed')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);

it('renders image and colour cells, column groups and summaries in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    // The page's `fixtures.custom-column` is a custom view with no component on purpose (it shows the placeholder).
    ComponentRegistry::checkViews(false);
    $this->beforeApplicationDestroyed(fn () => ComponentRegistry::checkViews(null));

    Post::factory()->create(['title' => 'Alpha', 'rating' => 2, 'title2' => 'two', 'tags' => ['news']]);
    Post::factory()->create(['title' => 'Bravo', 'rating' => 7, 'title2' => 'one', 'tags' => ['tech']]);

    visit("/{$panel}/columns")
        ->assertPresent('.fi-ta-cell-images .fi-ta-image.fi-circular.fi-stacked img')
        ->assertPresent('.fi-ta-cell-color .fi-ta-color-item.fi-copyable')
        ->assertPresent('.fi-ta-table-head-groups-row')
        ->assertSeeIn('.fi-ta-header-group-cell', 'Details')
        ->assertSeeIn('.fi-ta-summary-row', 'Summary')
        ->assertSeeIn('.fi-ta-summary-row', 'Total')
        ->assertSeeIn('.fi-ta-summary-row', '9')
        ->screenshot(filename: "inertia-table-summaries-{$panel}")
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);
