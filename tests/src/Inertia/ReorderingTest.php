<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Inertia\Pages\ReorderingPage;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\BrowserPointer;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    ReorderingPage::$isReorderAuthorized = true;

    $this->actingAs(User::factory()->create());

    $this->posts = collect(['First', 'Second', 'Third'])->map(fn (string $title, int $index): Post => Post::factory()->create([
        'title' => $title,
        'sort' => $index + 1,
        'is_published' => true,
    ]));
});

/**
 * @param  array<mixed>  $body
 */
function reorderRecords(string $url, array $body): TestResponse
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

it('sends the reorder toggle, and shows every record with its reorder label while reordering', function (): void {
    $table = $this->get('/react/reordering')->assertOk()->viewData('page')['props']['table'];

    expect($table['reordering'])->toMatchArray(['isReordering' => false, 'indicator' => 'Drag and drop the records into order.'])
        ->and($table['reordering']['triggerAction']['name'])->toBe('reorderRecords')
        ->and($table['queryString']['reordering'])->toBe('reordering')
        ->and($table['records'])->toHaveCount(2)
        ->and($table['records'][0]['reorderLabel'])->toBeNull();

    $table = $this->get('/react/reordering?reordering=1')->assertOk()->viewData('page')['props']['table'];

    expect($table['reordering']['isReordering'])->toBeTrue()
        ->and($table['pagination'])->toBeNull()
        ->and(array_column($table['records'], 'reorderLabel'))->toBe(['First', 'Second', 'Third'])
        ->and($table['columns'][0]['isSortable'])->toBeFalse();
});

it('saves a new order with the reorder method a Livewire table calls, and runs its hooks', function (): void {
    [$first, $second, $third] = $this->posts->map->getKey()->all();

    reorderRecords('/react/reordering', ['_order' => [$third, $first, $second], '_dragged' => $third])
        ->assertOk()
        ->assertJsonPath('order', [(string) $third, (string) $first, (string) $second]);

    expect(postTitlesBySort())->toBe(['Third', 'First', 'Second']);

    $this->get('/react/reordering')
        ->assertInertia(fn ($page) => $page->where('filament.notifications.0.title.html', "Reordered {$third},{$first},{$second}")->etc());
});

it('refuses an order naming a record the table query does not return', function (): void {
    [$first, $second, $third] = $this->posts->map->getKey()->all();

    $hidden = Post::factory()->create(['title' => 'Draft', 'sort' => 4, 'is_published' => false]);
    $other = Post::query()->max('id') + 100;

    reorderRecords('/react/reordering', ['_order' => [$hidden->getKey(), $first, $second, $third]])->assertForbidden();
    reorderRecords('/react/reordering', ['_order' => [$first, $other]])->assertForbidden();
    reorderRecords('/react/reordering', ['_order' => [$second, $first], '_dragged' => $hidden->getKey()])->assertStatus(400);

    expect(postTitlesBySort())->toBe(['First', 'Second', 'Third'])
        ->and($hidden->refresh()->sort)->toBe(4);
});

it('refuses to reorder a table that is not reorderable, or not for this user', function (): void {
    [$first, $second] = $this->posts->map->getKey()->all();

    ReorderingPage::$isReorderAuthorized = false;

    reorderRecords('/react/reordering', ['_order' => [$second, $first]])->assertForbidden();

    expect($this->get('/react/reordering')->viewData('page')['props']['table']['reordering'])->toBeNull();

    ReorderingPage::$isReorderAuthorized = true;

    // A table without `reorderable()`.
    reorderRecords('/react/columns', ['_order' => [$second, $first]])->assertForbidden();

    expect(postTitlesBySort())->toBe(['First', 'Second', 'Third']);
});

it('refuses malformed orders and guests', function (): void {
    [$first, $second] = $this->posts->map->getKey()->all();

    reorderRecords('/react/reordering', [])->assertStatus(400);
    reorderRecords('/react/reordering', ['_order' => 'nope'])->assertStatus(400);
    reorderRecords('/react/reordering', ['_order' => [$first, $first]])->assertStatus(400);
    reorderRecords('/react/reordering', ['_order' => ['a' => $first]])->assertStatus(400);
    reorderRecords('/react/reordering', ['_order' => [[$first]]])->assertStatus(400);
    reorderRecords('/react/reordering', ['_order' => [$second, $first], '_table' => ['relationManager' => 'missing']])->assertNotFound();

    auth()->logout();

    reorderRecords('/react/reordering', ['_order' => [$second, $first]])->assertUnauthorized();

    expect(postTitlesBySort())->toBe(['First', 'Second', 'Third']);
});

it('reorders a row by dragging it, and keeps the order after a reload, in the browser', function (): void {
    Artisan::call('filament:assets');

    $page = visit('/react/reordering')
        ->assertSee('First')
        ->assertDontSee('Third')
        ->click('.fi-ta-header-toolbar .fi-icon-btn')
        ->assertQueryStringHas('reordering', '1')
        ->assertSee('Drag and drop the records into order.')
        ->assertSee('Third')
        ->assertPresent('tbody.fi-ta-records tr[data-sortable-item] .fi-ta-reorder-handle');

    BrowserPointer::drag($page, 'tbody.fi-ta-records tr:nth-child(3)', 'tbody.fi-ta-records tr:nth-child(1)', offsetY: -10);

    $page->assertSee('Reordered')
        ->assertSeeIn('tbody.fi-ta-records tr:nth-child(1) .fi-ta-text', 'Third');

    expect(postTitlesBySort())->toBe(['Third', 'First', 'Second']);

    $page->screenshot(filename: 'inertia-reordering');

    // The keyboard picks a record up from its handle, moves it with the arrow keys and drops it.
    $page->navigate('/react/reordering?reordering=1')
        ->assertSeeIn('tbody.fi-ta-records tr:nth-child(1) .fi-ta-text', 'Third')
        ->assertMissing('[data-table-reorder-direction]')
        ->assertPresent('.fi-ta-reorder-handle[aria-roledescription]');
    // dnd-kit measures the items once a record is picked up, so the arrow keys wait for that, as a person does.
    $page->keys('tbody.fi-ta-records tr:nth-child(3) .fi-ta-reorder-handle', ['Space'])
        ->wait(0.5)
        ->keys('tbody.fi-ta-records tr:nth-child(3) .fi-ta-reorder-handle', ['ArrowUp'])
        ->wait(0.5);
    $page->keys('tbody.fi-ta-records tr:nth-child(3) .fi-ta-reorder-handle', ['Space'])
        ->assertSeeIn('tbody.fi-ta-records tr:nth-child(2) .fi-ta-text', 'Second');

    expect(postTitlesBySort())->toBe(['Third', 'Second', 'First']);

    $page->navigate('/react/reordering?reordering=1')
        ->assertSeeIn('tbody.fi-ta-records tr:nth-child(1) .fi-ta-text', 'Third')
        ->assertSeeIn('tbody.fi-ta-records tr:nth-child(3) .fi-ta-text', 'First')
        ->click('.fi-ta-header-toolbar .fi-icon-btn')
        ->assertQueryStringMissing('reordering')
        ->assertDontSee('Drag and drop the records into order.')
        ->assertNoJavaScriptErrors();
})->group('browser');
