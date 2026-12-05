<?php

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

it('searches and creates related records in the browser', function (): void {
    Artisan::call('filament:assets');

    Post::factory()->create(['author_id' => $this->user->getKey(), 'title' => 'Existing related post']);

    $page = visit("/react/users/{$this->user->getKey()}/edit");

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
});

it('sends the record sub-navigation of an Inertia resource page and renders it in the browser', function (): void {
    Artisan::call('filament:assets');

    $this->get("/react/users/{$this->user->getKey()}/edit")
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.subNavigation.position', 'start')
            ->where('page.subNavigation.groups.0.items.0.isActive', true)
            ->where('page.subNavigation.groups.0.items.0.url', url("/react/users/{$this->user->getKey()}/edit"))
            ->etc());

    visit("/react/users/{$this->user->getKey()}/edit")
        ->assertVisible('.fi-page-sub-navigation-sidebar [aria-current="page"]')
        ->assertNoJavaScriptErrors();
});
