<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\ActionRequests;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create(['name' => 'Zed Admin']));

    $this->ada = User::factory()->create(['name' => 'Ada Lovelace']);
    $this->grace = User::factory()->create(['name' => 'Grace Hopper']);
});

/**
 * @param  array<string, mixed>  $body
 */
function callColumnMethod(array $body): TestResponse
{
    return test()->postJson('/react/searchable-columns', $body, [PageController::ENDPOINT_HEADER => 'column-method']);
}

it('sends a searchable select column as the JavaScript select, with the label of its state', function (): void {
    $post = Post::factory()->create(['author_id' => $this->ada->getKey(), 'title2' => 'news']);

    $table = $this->get('/react/searchable-columns')->assertOk()->viewData('page')['props']['table'];
    $cell = $table['records'][0]['cells'][1];

    expect($cell['props'])->toMatchArray([
        'isNative' => false,
        'isSearchable' => true,
        'hasDynamicSearchResults' => true,
        'optionLabel' => 'Ada Lovelace',
        'recordKey' => (string) $post->getKey(),
    ]);
});

it('searches the options of a select column through the column method endpoint, and saves the choice', function (): void {
    $post = Post::factory()->create(['author_id' => $this->ada->getKey()]);

    callColumnMethod(['_column' => 'author_id', '_record' => $post->getKey(), '_columnMethod' => 'getOptionsSearchResultsForJs', '_arguments' => ['search' => 'gra']])
        ->assertOk()
        ->assertJsonPath('result', [['label' => 'Grace Hopper', 'value' => (string) $this->grace->getKey(), 'isDisabled' => false]]);

    callColumnMethod(['_column' => 'author_id', '_record' => $post->getKey(), '_columnMethod' => 'getOptionLabel', '_arguments' => ['withDefault' => false]])
        ->assertOk()
        ->assertJsonPath('result', 'Ada Lovelace');

    $this->postJson('/react/searchable-columns', ['_column' => 'author_id', '_record' => $post->getKey(), '_value' => $this->grace->getKey(), '_table' => []], [PageController::ENDPOINT_HEADER => 'column'])
        ->assertOk();

    expect($post->refresh()->author_id)->toBe($this->grace->getKey());
});

it('refuses column methods that are not exposed, unknown columns and records, unknown arguments and guests', function (): void {
    $post = Post::factory()->create();

    callColumnMethod(['_column' => 'author_id', '_record' => $post->getKey(), '_columnMethod' => 'getOptions'])->assertForbidden();
    callColumnMethod(['_column' => 'author_id', '_record' => $post->getKey(), '_columnMethod' => 'updateState'])->assertForbidden();
    callColumnMethod(['_column' => 'missing', '_record' => $post->getKey(), '_columnMethod' => 'getOptionsForJs'])->assertNotFound();
    callColumnMethod(['_column' => 'author_id', '_record' => 'missing', '_columnMethod' => 'getOptionsForJs'])->assertNotFound();
    callColumnMethod(['_column' => 'author_id', '_record' => $post->getKey(), '_columnMethod' => 'getOptionsSearchResultsForJs', '_arguments' => ['query' => 'a']])->assertStatus(400);
    callColumnMethod(['_column' => 'author_id', '_record' => $post->getKey(), '_columnMethod' => 'getOptionsSearchResultsForJs'])->assertStatus(400);
    callColumnMethod(['_column' => 'author_id'])->assertStatus(400);

    auth()->logout();

    callColumnMethod(['_column' => 'author_id', '_record' => $post->getKey(), '_columnMethod' => 'getOptionsForJs'])->assertUnauthorized();
});

it('sends the selectable record keys of each group, across pages, with its checkbox', function (): void {
    $news = Post::factory()->count(4)->create(['title2' => 'news']);
    $guides = Post::factory()->count(2)->create(['title2' => 'guides']);

    $table = $this->get('/react/searchable-columns')->assertOk()->viewData('page')['props']['table'];
    $headers = collect($table['records'])->pluck('groupHeader')->filter()->values();

    expect($headers[0]['title'])->toBe('guides')
        ->and($headers[0]['checkbox']['recordKeys'])->toBe($guides->map(fn (Post $post): string => (string) $post->getKey())->all())
        ->and($headers[0]['checkbox']['label'])->toContain('guides')
        ->and($headers[1]['checkbox']['recordKeys'])->toBe($news->map(fn (Post $post): string => (string) $post->getKey())->all());

    // The keys of a group are records of the table's query, so a bulk action given them receives those records.
    ActionRequests::run('/react/searchable-columns', ['name' => 'count', 'context' => ['table' => true, 'bulk' => true], 'arguments' => [], 'data' => []], [
        '_selectedTableRecords' => $headers[1]['checkbox']['recordKeys'],
    ])->assertInertia(fn ($page) => $page->where('filament.notifications.0.title.html', 'Counted 4')->etc());
});

it('searches a select column\'s options and selects a whole group in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $post = Post::factory()->create(['title' => 'Kept', 'author_id' => $this->ada->getKey(), 'title2' => 'news']);
    Post::factory()->count(3)->create(['title2' => 'news']);

    $select = ".fi-ta-row:has(.fi-ta-record-checkbox[value=\"{$post->getKey()}\"]) .fi-ta-select";

    $page = visit("/{$panel}/searchable-columns")
        ->assertSeeIn("{$select} .fi-select-input-value-label", 'Ada Lovelace');

    $page->click("{$select} .fi-select-input-btn")
        ->type('.fi-select-input-search-ctn input', 'gra')
        ->click('.fi-select-input-option:has-text("Grace Hopper")')
        ->assertSeeIn("{$select} .fi-select-input-value-label", 'Grace Hopper');

    expect($post->refresh()->author_id)->toBe($this->grace->getKey());

    $page->click('.fi-ta-group-checkbox')
        ->assertSee('4 records selected')
        ->screenshot(filename: $panel === 'react' ? 'inertia-searchable-columns' : 'inertia-vue-searchable-columns')
        ->click('.fi-ta-group-checkbox')
        ->assertDontSee('records selected')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue'])->group('browser');
