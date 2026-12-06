<?php

use Filament\Infolists\Components\CodeEntry;
use Filament\Infolists\Components\ColorEntry;
use Filament\Infolists\Components\IconEntry;
use Filament\Infolists\Components\ImageEntry;
use Filament\Infolists\Components\KeyValueEntry;
use Filament\Infolists\Components\RepeatableEntry;
use Filament\Infolists\Components\TextEntry;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

/**
 * @return array<string, array<string, mixed>>
 */
function infolistEntries(array $page): array
{
    $entries = [];

    $walk = function (array $node) use (&$walk, &$entries): void {
        foreach ($node['components'] ?? [] as $component) {
            if (str_starts_with($component['type'] ?? '', 'Filament\\Infolists\\Components\\')) {
                $entries[$component['key'] ?? $component['type']] ??= $component;
            }

            foreach ($component['schemas'] ?? [] as $schema) {
                $walk($schema);
            }
        }
    };

    $walk($page['content'] ?? []);

    return $entries;
}

function createInfolistPost(): Post
{
    return Post::factory()->create([
        'title' => 'Hello',
        'tags' => ['news', 'tech'],
        'content' => null,
        'rating' => 7,
        'is_published' => true,
        'config' => ['theme' => 'dark', 'size' => 3],
        'json' => ['a' => 1],
        'json_array_of_objects' => [['name' => 'First'], ['name' => 'Second']],
    ]);
}

it('sends every entry of a view page as data', function (): void {
    $post = createInfolistPost();

    $page = $this->get("/react/posts/{$post->getKey()}")->assertOk()->viewData('page')['props']['page'];
    $entries = collect(infolistEntries($page))->keyBy(fn (array $entry): string => str($entry['key'])->afterLast('.')->toString());

    expect($entries->pluck('type')->unique()->values()->all())->toEqualCanonicalizing([
        TextEntry::class,
        IconEntry::class,
        ImageEntry::class,
        ColorEntry::class,
        KeyValueEntry::class,
        CodeEntry::class,
        RepeatableEntry::class,
    ]);

    $title = $entries['title'];
    expect($title['props']['label'])->toBe('Title')
        ->and($title['props']['content']['layout'])->toBe('single')
        ->and($title['props']['content']['items'][0]['text'])->toBe('Hello')
        ->and($title['props']['content']['items'][0]['copyable']['message'])->toBe('Copied the title')
        ->and($title['props']['content']['attributes']['class'])->toContain('fi-in-text')
        ->and($title['schemas'])->toHaveKeys(['after_label', 'below_content']);

    $tags = $entries['tags']['props']['content'];
    expect($tags['layout'])->toBe('block')
        ->and($tags['classPrefix'])->toBe('fi-in')
        ->and($tags['items'][0]['content']['class'])->toContain('fi-badge')
        ->and($tags['items'][1]['isOverListLimit'])->toBeTrue()
        ->and($tags['listLimit']['isExpandable'])->toBeTrue();

    $content = $entries['content']['props'];
    expect($content['hasInlineLabel'])->toBeTrue()
        ->and($content['content']['isEmpty'])->toBeTrue()
        ->and($content['content']['placeholder'])->toBe('No content')
        ->and($content['content']['classPrefix'])->toBe('fi-in');

    expect($entries['rating']['props']['url'])->toBe('https://example.com/ratings/7')
        ->and($entries['rating']['props']['shouldOpenUrlInNewTab'])->toBeTrue()
        ->and($entries['is_published']['props']['content']['items'][0]['attributes']['class'])->toContain('fi-color-success')
        ->and($entries['cover']['props']['content']['items'][0]['src'])->toBe('https://example.com/cover.png')
        ->and($entries['cover']['props']['content']['attributes']['class'])->toContain('fi-circular')
        ->and($entries['color']['props']['content']['items'][0]['color'])->toBe('#00ff00')
        ->and($entries['config']['props']['rows'])->toBe([['key' => 'theme', 'value' => 'dark'], ['key' => 'size', 'value' => '3']])
        ->and($entries['json']['props']['content']['html'])->toContain('phiki')
        ->and($entries['json_array_of_objects']['props']['layout'])->toBe('list')
        ->and($entries['json_array_of_objects']['props']['itemKeys'])->toHaveCount(2)
        ->and($entries['items_table']['props']['layout'])->toBe('table')
        ->and($entries['items_table']['props']['tableColumns'][0]['label'])->toBe('Name');

    $itemKey = $entries['json_array_of_objects']['props']['itemKeys'][0];
    expect($entries['json_array_of_objects']['schemas'][$itemKey]['components'][0]['props']['content']['items'][0]['text'])->toBe('First');
});

it('runs an entry\'s suffix action through the action endpoint', function (): void {
    $post = createInfolistPost();
    $post->update(['content' => 'Something']);

    $page = $this->get("/react/posts/{$post->getKey()}")->viewData('page')['props']['page'];
    $content = collect(infolistEntries($page))->first(fn (array $entry): bool => str_ends_with($entry['key'], '.content'));
    $mount = $content['props']['content']['suffixActions'][0]['mount'];

    expect($mount['name'])->toBe('clearContent')
        ->and($mount['context'])->toHaveKey('schemaComponent');

    $this->post("/react/posts/{$post->getKey()}", [
        '_action' => ['name' => $mount['name'], 'context' => $mount['context'], 'arguments' => [], 'data' => [], 'parents' => []],
    ], ['X-Inertia' => 'true', 'X-Filament-Endpoint' => 'action'])->assertOk();

    expect($post->refresh()->content)->toBeNull();
});

it('opens a view action\'s modal with its infolist', function (): void {
    $post = createInfolistPost();

    $this->get('/react/columns?_action=' . urlencode(json_encode([
        'name' => 'preview',
        'context' => ['recordKey' => (string) $post->getKey(), 'table' => true],
        'arguments' => [],
        'data' => [],
        'parents' => [],
    ])), [
        'X-Inertia' => 'true',
        'X-Inertia-Partial-Component' => 'filament-panels::pages.page',
        'X-Inertia-Partial-Data' => 'actions,filament,errors',
        'X-Filament-Endpoint' => 'action',
    ])
        ->assertOk()
        ->assertJsonPath('props.actions.modals.0.name', 'preview')
        ->assertJsonPath('props.actions.modals.0.schema.components.0.type', TextEntry::class)
        ->assertJsonPath('props.actions.modals.0.schema.components.0.props.content.items.0.text', 'Hello');
});

it('shows a view page\'s infolist in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $post = createInfolistPost();

    visit("/{$panel}/posts/{$post->getKey()}")
        ->assertSeeIn('.fi-in-entry .fi-in-entry-label', 'Title')
        ->assertSeeIn('.fi-in-text', 'Hello')
        ->assertSee('The headline')
        ->assertSee('Shown in lists')
        ->assertSee('No content')
        ->assertSeeIn('.fi-in-key-value', 'theme')
        ->assertPresent('.fi-in-code pre')
        ->assertSee('First')
        ->assertSee('Second')
        ->assertPresent('.fi-in-table-repeatable table')
        ->assertDontSee('tech')
        ->click('Show 1 more')
        ->assertSee('tech')
        ->screenshot(filename: "inertia-{$panel}-infolist")
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);
