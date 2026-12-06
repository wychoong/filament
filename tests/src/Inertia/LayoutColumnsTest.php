<?php

use Filament\Tables\Columns\Layout\Grid;
use Filament\Tables\Columns\Layout\Split;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

it('sends the columns layout of each record as a tree, with the content grid and the collapsible panel', function (): void {
    $post = Post::factory()->create(['title' => 'Layouts', 'rating' => 4, 'is_published' => true, 'content' => 'Body']);

    $table = $this->get('/react/layout-columns')->assertOk()->viewData('page')['props']['table'];

    expect($table['columnsLayout']['content']['class'])->toContain('fi-ta-content')
        ->toContain('fi-ta-content-grid')
        ->and($table['columnsLayout']['content']['style'])->toContain('--cols-md')
        ->and($table['columnsLayout']['sorting']['options'])->toBe([
            ['value' => 'title', 'label' => 'Title'],
            ['value' => 'rating', 'label' => 'Rating'],
        ])
        ->and($table['columnsLayout']['recordActionsClass'])->toContain('fi-ta-actions');

    $record = $table['records'][0];

    expect($record['key'])->toBe((string) $post->getKey())
        ->and($record['class'])->toContain('fi-ta-record')
        ->and($record['cells'])->toBe([]);

    [$split] = $record['layout'];

    expect($split)->toMatchArray(['kind' => 'layout', 'type' => 'Filament\Tables\Columns\Layout\Split'])
        ->and($split['attributes']['class'])->toBe('fi-ta-split md:fi-ta-split');

    [$stack, $icon] = $split['components'];

    expect($stack['type'])->toBe('Filament\Tables\Columns\Layout\Stack')
        ->and($stack['attributes']['class'])->toBe('fi-ta-stack fi-align-start fi-gap-sm')
        ->and($stack['wrapper']['class'])->toContain('fi-growable')
        ->and($stack['components'][0])->toMatchArray(['kind' => 'column', 'name' => 'title'])
        ->and($stack['components'][1]['cell']['props']['items'][0]['state'] ?? json_encode($stack['components'][1]['cell']))->toContain('Rated 4')
        ->and($icon['name'])->toBe('is_published')
        ->and($icon['wrapper']['class'] ?? '')->not->toContain('fi-growable');

    expect($record['collapsible']['isCollapsed'])->toBeTrue()
        ->and($record['collapsible']['node']['type'])->toBe('Filament\Tables\Columns\Layout\Panel')
        ->and($record['collapsible']['node']['wrapper'])->toBeNull()
        ->and($record['collapsible']['node']['components'][0]['attributes']['class'])->toContain('fi-ta-grid')
        ->and(array_column($record['collapsible']['node']['components'][0]['components'], 'name'))->toBe(['content', 'author_id']);
});

it('renders the Blade markup unchanged for a Livewire table with a columns layout', function (): void {
    $split = Split::make([])->from('md');

    expect($split->toEmbeddedHtml())->toContain('class="fi-ta-split md:fi-ta-split"');

    $grid = Grid::make(['default' => 1, 'lg' => 3]);

    expect($grid->getFrontendContainerAttributes()['class'])->toBe('fi-grid lg:fi-grid-cols fi-ta-grid fi-gap-sm lg:fi-gap-lg')
        ->and(preg_replace('/\s+/', ' ', $grid->toEmbeddedHtml()))->toContain('class="fi-grid lg:fi-grid-cols fi-ta-grid fi-gap-sm lg:fi-gap-lg"');
});

it('renders a columns layout as cards in a content grid, expands the panel, sorts and selects in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    Post::factory()->create(['title' => 'Beta', 'rating' => 2, 'content' => 'Second body']);
    Post::factory()->create(['title' => 'Alpha', 'rating' => 5, 'content' => 'First body']);

    $page = visit("/{$panel}/layout-columns")
        ->assertPresent('.fi-ta-ctn.fi-ta-ctn-with-content-layout')
        ->assertPresent('.fi-ta-content.fi-ta-content-grid[role="list"] > .fi-ta-record .fi-ta-split .fi-ta-stack .fi-ta-col')
        ->assertSee('Rated 2')
        ->assertDontSee('Second body');

    $page->click('.fi-ta-record:first-child .fi-ta-record-collapse-btn')
        ->assertSee('Second body')
        ->assertPresent('.fi-ta-record:first-child .fi-ta-record-content.fi-collapsible .fi-ta-panel .fi-ta-grid');

    $page->select('.fi-ta-sorting-settings select', 'title')
        ->assertQueryStringHas('sort', 'title:asc')
        ->assertSeeIn('.fi-ta-record:first-child', 'Alpha')
        ->click('.fi-ta-record:first-child .fi-ta-record-checkbox')
        ->assertSee('1 record selected')
        ->screenshot(filename: $panel === 'react' ? 'inertia-layout-columns' : 'inertia-vue-layout-columns')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue'])->group('browser');
