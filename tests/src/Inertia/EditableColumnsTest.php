<?php

use Filament\Tables\Columns\CheckboxColumn;
use Filament\Tables\Columns\SelectColumn;
use Filament\Tables\Columns\TextInputColumn;
use Filament\Tables\Columns\ToggleColumn;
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

/**
 * @param  array<string, mixed>  $table
 */
function updateColumn(string $column, int | string $record, mixed $value, string $url = '/react/editable-columns', array $table = []): TestResponse
{
    return test()->postJson($url, [
        '_column' => $column,
        '_record' => (string) $record,
        '_value' => $value,
        '_table' => $table,
    ], ['X-Filament-Endpoint' => 'column']);
}

it('sends the cells of editable columns as data', function (): void {
    $post = Post::factory()->create(['title' => 'Hello', 'string_backed_enum' => 'one', 'is_published' => true, 'rating' => 99]);

    $this->get('/react/editable-columns')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('table.columns', fn ($columns): bool => collect($columns)->pluck('type')->all() === [
                TextInputColumn::class,
                SelectColumn::class,
                ToggleColumn::class,
                CheckboxColumn::class,
                TextInputColumn::class,
            ])
            ->where('table.records.0.cells.0.props.name', 'title')
            ->where('table.records.0.cells.0.props.recordKey', (string) $post->getKey())
            ->where('table.records.0.cells.0.props.state', 'Hello')
            ->where('table.records.0.cells.0.props.isDisabled', false)
            ->where('table.records.0.cells.0.props.type', 'text')
            ->where('table.records.0.cells.0.props.attributes.class', 'fi-ta-text-input')
            ->where('table.records.0.cells.0.props.inputAttributes.class', 'fi-input fi-align-start')
            ->where('table.records.0.cells.0.props.messages.saved', 'Change saved.')
            ->where('table.records.0.cells.1.props.state', 'one')
            ->where('table.records.0.cells.1.props.options', [
                ['value' => 'one', 'label' => 'One', 'isDisabled' => false],
                ['value' => 'two', 'label' => 'Two', 'isDisabled' => false],
            ])
            ->where('table.records.0.cells.2.props.state', true)
            ->where('table.records.0.cells.2.props.isDisabled', true)
            ->where('table.records.0.cells.2.props.onClass', fn (string $class): bool => str_contains($class, 'fi-toggle-on') && str_contains($class, 'fi-color-primary'))
            ->where('table.records.0.cells.3.props.state', true)
            ->where('table.records.0.cells.4.props.isDisabled', true)
            ->etc());
});

it('saves an editable column through the page, with the column\'s own update logic and hooks', function (): void {
    $post = Post::factory()->create(['title' => 'Hello', 'string_backed_enum' => 'one', 'is_published' => false, 'rating' => 3]);

    updateColumn('title', $post->getKey(), 'Renamed')->assertOk()->assertJson(['error' => null]);
    updateColumn('string_backed_enum', $post->getKey(), 'two')->assertOk();
    updateColumn('is_published', $post->getKey(), true)->assertOk();
    updateColumn('is_rated', $post->getKey(), false)->assertOk();

    $post->refresh();

    expect($post->title)->toBe('Renamed')
        ->and($post->string_backed_enum->value)->toBe('two')
        ->and($post->is_published)->toBeTrue()
        ->and($post->rating)->toBe(0);

    // The notification sent by `afterStateUpdated()` is shown with the table reload that follows.
    $this->get('/react/editable-columns', ['X-Inertia' => 'true', 'X-Inertia-Partial-Component' => 'filament-panels::pages.page', 'X-Inertia-Partial-Data' => 'table,filament,errors'])
        ->assertJsonPath('props.filament.notifications.0.title.html', 'Saved Renamed');
});

it('returns the column\'s validation error to the cell without saving', function (): void {
    $post = Post::factory()->create(['title' => 'Hello']);

    updateColumn('title', $post->getKey(), str_repeat('a', 30))
        ->assertStatus(422)
        ->assertJson(['error' => 'The title field must not be greater than 20 characters.']);

    updateColumn('title', $post->getKey(), '')
        ->assertStatus(422)
        ->assertJson(['error' => 'The title field is required.']);

    updateColumn('string_backed_enum', $post->getKey(), 'three')->assertStatus(422);

    expect($post->refresh()->title)->toBe('Hello');
});

it('refuses records outside the table\'s query, unknown, hidden, disabled and read-only columns', function (): void {
    $post = Post::factory()->create(['title' => 'Hello', 'rating' => 3, 'is_published' => false]);
    $outside = Post::factory()->create(['title' => 'Outside', 'rating' => 150]);
    $disabledForRecord = Post::factory()->create(['title' => 'Locked', 'rating' => 99, 'is_published' => false]);

    // A record the table's query does not return.
    updateColumn('title', $outside->getKey(), 'Forged')->assertNotFound();
    updateColumn('title', 'not-a-key', 'Forged')->assertNotFound();

    // Columns that do not exist or are not editable.
    updateColumn('nope', $post->getKey(), 'Forged')->assertNotFound();
    updateColumn('rating', $post->getKey(), 50)->assertNotFound();

    // A hidden column, a disabled column, and a column disabled for this record.
    updateColumn('title2', $post->getKey(), 'Forged')->assertForbidden();
    updateColumn('content', $post->getKey(), 'Forged')->assertForbidden();
    updateColumn('is_published', $disabledForRecord->getKey(), true)->assertForbidden();

    // A table host the page does not have.
    updateColumn('title', $post->getKey(), 'Forged', table: ['relationManager' => 'nope'])->assertNotFound();

    // Malformed requests.
    $this->postJson('/react/editable-columns', ['_record' => '1'], ['X-Filament-Endpoint' => 'column'])->assertStatus(400);

    expect($outside->refresh()->title)->toBe('Outside')
        ->and($post->refresh()->title)->toBe('Hello')
        ->and($post->title2)->toBeNull()
        ->and($disabledForRecord->refresh()->is_published)->toBeFalse();
});

it('refuses a guest', function (): void {
    $post = Post::factory()->create(['title' => 'Hello']);

    auth()->logout();

    updateColumn('title', $post->getKey(), 'Forged')->assertUnauthorized();

    expect($post->refresh()->title)->toBe('Hello');
});

it('edits cells in the browser: a text input with a validation error, a toggle and a select', function (string $panel): void {
    Artisan::call('filament:assets');

    $post = Post::factory()->create(['title' => 'Hello', 'string_backed_enum' => 'one', 'is_published' => false, 'rating' => 3]);

    $page = visit("/{$panel}/editable-columns");

    $page
        ->assertValue('.fi-ta-cell-title input', 'Hello')
        ->fill('.fi-ta-cell-title input', str_repeat('a', 30))
        ->keys('.fi-ta-cell-title input', 'Enter')
        ->assertPresent('.fi-ta-cell-title .fi-input-wrp.fi-invalid')
        ->assertSeeIn('.fi-ta-cell-title [role="status"]', 'must not be greater than 20 characters')
        ->fill('.fi-ta-cell-title input', 'Renamed')
        ->keys('.fi-ta-cell-title input', 'Enter')
        ->assertSee('Saved Renamed')
        ->assertNotPresent('.fi-ta-cell-title .fi-input-wrp.fi-invalid')
        ->click('.fi-ta-cell-is-published [role="switch"]')
        ->assertAttribute('.fi-ta-cell-is-published [role="switch"]', 'aria-checked', 'true')
        ->select('.fi-ta-cell-string-backed-enum select', 'two')
        ->assertNoJavaScriptErrors();

    // Wait for the select's save to reach the server.
    $page->assertSeeIn('.fi-ta-cell-string-backed-enum [role="status"]', 'Change saved.');

    $post->refresh();

    expect($post->title)->toBe('Renamed')
        ->and($post->is_published)->toBeTrue()
        ->and($post->string_backed_enum->value)->toBe('two');
})->with(['react', 'vue']);
