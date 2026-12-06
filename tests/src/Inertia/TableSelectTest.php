<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\ActionRequests;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());

    $this->posts = collect(['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'])
        ->map(fn (string $title, int $index): Post => Post::factory()->create(['title' => $title, 'is_published' => true, 'rating' => ($index % 2) ? 5 : 1]));

    $this->unpublished = Post::factory()->create(['title' => 'Draft', 'is_published' => false]);
});

/**
 * @return array<string, mixed>
 */
function findTableSelectPageField(string $statePath): array
{
    $page = test()->get('/react/table-select')->assertOk()->viewData('page');

    $find = function (array $schema) use (&$find, $statePath): ?array {
        foreach ($schema['components'] ?? [] as $component) {
            if (($component['statePath'] ?? null) === $statePath) {
                return $component;
            }

            foreach (($component['schemas'] ?? []) ?: [] as $childSchema) {
                if ($found = $find($childSchema)) {
                    return $found;
                }
            }
        }

        return null;
    };

    return $find($page['props']['page']['content']) ?? throw new Exception("The [{$statePath}] field was not sent.");
}

/**
 * @param  array<string, mixed>  $tableState
 * @param  array<string, mixed>  $state
 */
function requestTableSelectTable(string $componentKey, array $tableState = [], array $state = [], array $extra = []): TestResponse
{
    return test()->postJson('/react/table-select', [
        '_component' => $componentKey,
        '_componentMethod' => 'getTableForJs',
        '_arguments' => ['tableState' => $tableState],
        '_state' => ['data' => $state],
        ...$extra,
    ], [PageController::ENDPOINT_HEADER => 'component']);
}

it('sends the field with its table, built from the field’s own configuration', function (): void {
    $field = findTableSelectPageField('data.posts');

    expect($field['type'])->toBe('filament-forms::components.table-select')
        ->and($field['props'])->toMatchArray(['isMultiple' => true, 'maxItems' => 3])
        ->and($field['props']['table']['records'])->toHaveCount(2)
        ->and($field['props']['table']['records'][0]['isSelectable'])->toBeTrue()
        ->and($field['props']['table']['queryString'])->toMatchArray(['search' => 'search', 'sort' => 'sort', 'page' => 'page']);

    expect(findTableSelectPageField('data.related')['type'])->toBe('filament-forms::components.modal-table-select');
});

it('builds the table from the state in the request body, keeping only whitelisted keys of the right shape', function (): void {
    $response = requestTableSelectTable('form.posts', ['search' => 'charl', 'perPage' => '5'])->assertOk();

    expect($response->json('result.records'))->toHaveCount(1)
        ->and($response->json('result.search.value'))->toBe('charl');

    $paged = requestTableSelectTable('form.posts', ['page' => 2])->assertOk();
    expect($paged->json('result.records'))->toHaveCount(2)
        ->and($paged->json('result.records.0.key'))->toBe((string) $this->posts[2]->getKey());

    $sorted = requestTableSelectTable('form.posts', ['sort' => 'title:desc'])->assertOk();
    expect($sorted->json('result.records.0.key'))->toBe((string) $this->posts[4]->getKey());

    $filtered = requestTableSelectTable('form.posts', ['filters' => ['rating' => ['value' => '5']], 'perPage' => '5'])->assertOk();
    expect($filtered->json('result.records'))->toHaveCount(2);

    // Keys outside the whitelist, and values of the wrong shape, are ignored: the default table comes back.
    $ignored = requestTableSelectTable('form.posts', [
        'search' => ['nested'],
        'page' => 'two',
        'perPage' => '-1',
        'reordering' => '1',
        'group' => 'title',
        'tableConfiguration' => base64_encode(User::class),
        'relationshipName' => 'author',
    ])->assertOk();

    expect($ignored->json('result.records'))->toHaveCount(2)
        ->and($ignored->json('result.records.0.key'))->toBe((string) $this->posts[0]->getKey())
        ->and($ignored->json('result.reordering'))->toBeNull()
        ->and($ignored->json('result.search.value'))->toBeNull();
});

it('refuses a request for an unknown field, and a guest', function (): void {
    requestTableSelectTable('form.missing')->assertNotFound();

    auth()->logout();

    requestTableSelectTable('form.posts')->assertUnauthorized();
});

it('saves a selection the table’s query returns, and refuses a forged record key', function (): void {
    [$alpha, $bravo] = [$this->posts[0]->getKey(), $this->posts[1]->getKey()];

    $this->post('/react/table-select', [
        '_method_name' => 'save',
        '_state' => ['data' => ['posts' => [(string) $alpha, (string) $bravo], 'featured' => (string) $bravo, 'related' => [(string) $alpha]]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', [])
            ->where('filament.notifications.0.title.html', 'Saved selection')
            ->etc());

    foreach ([
        'an unpublished post' => ['posts' => [(string) $alpha, (string) $this->unpublished->getKey()]],
        'a key that does not exist' => ['featured' => '999999'],
        'a forged key in the modal table select' => ['related' => [(string) $this->unpublished->getKey()]],
    ] as $state) {
        $field = array_key_first($state);

        $this->post('/react/table-select', [
            '_method_name' => 'save',
            '_state' => ['data' => $state],
        ], [PageController::ENDPOINT_HEADER => 'submit'])
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->where('errors', fn ($errors): bool => filled($errors["data.{$field}"] ?? null))
                ->where('filament.notifications', [])
                ->etc());
    }
});

it('opens the modal table select’s modal with its table, and sets the field from the chosen records', function (): void {
    ActionRequests::open('/react/table-select', ['name' => 'select', 'context' => ['schemaComponent' => 'form.related']])
        ->assertOk()
        ->assertJsonPath('props.actions.modals.0.name', 'select');

    $alpha = (string) $this->posts[0]->getKey();

    // The modal's table select asks for its table with the open action restored.
    $table = requestTableSelectTable('mountedActionSchema0.selection', ['search' => 'alp'], extra: [
        '_action' => ['name' => 'select', 'context' => ['schemaComponent' => 'form.related'], 'arguments' => [], 'data' => ['selection' => []]],
    ])->assertOk();

    expect($table->json('result.records'))->toHaveCount(1)
        ->and($table->json('result.records.0.key'))->toBe($alpha);

    $response = ActionRequests::run('/react/table-select', [
        'name' => 'select',
        'context' => ['schemaComponent' => 'form.related'],
        'data' => ['selection' => [$alpha]],
    ])->assertOk();

    expect($response->viewData('page')['props']['page']['state']['data']['related'])->toBe([$alpha]);

    // A record outside the table's query is refused in the modal too.
    $refused = ActionRequests::run('/react/table-select', [
        'name' => 'select',
        'context' => ['schemaComponent' => 'form.related'],
        'data' => ['selection' => [(string) $this->unpublished->getKey()]],
    ])->assertOk();

    expect($refused->viewData('page')['props']['errors'])->toHaveKey('mountedActions.0.data.selection');
});

it('searches, pages, selects and saves records in a table select and a modal table select in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $posts = '[id="form.posts"]';

    $page = visit("/{$panel}/table-select")
        ->assertSee('Table select')
        ->assertSeeIn($posts, 'Alpha')
        ->assertDontSeeIn($posts, 'Charlie');

    // The next page comes from the component endpoint; the URL keeps no table state.
    $page->click("{$posts} .fi-pagination-item-btn[rel=\"next\"]")
        ->assertSeeIn($posts, 'Charlie')
        ->assertDontSeeIn($posts, 'Alpha')
        ->assertQueryStringMissing('page')
        ->click("{$posts} tbody tr:first-child .fi-ta-record-checkbox")
        ->type("{$posts} .fi-ta-search-field input", 'alp')
        ->assertSeeIn($posts, 'Alpha')
        ->assertDontSeeIn($posts, 'Charlie')
        ->assertQueryStringMissing('search')
        ->click("{$posts} tbody tr:first-child .fi-ta-record-checkbox")
        ->assertSeeIn($posts, '2 records selected');

    // A single table select keeps the record chosen last.
    $featured = '[id="form.featured"]';

    $page->click("{$featured} tbody tr:nth-child(1) .fi-ta-record-checkbox")
        ->click("{$featured} tbody tr:nth-child(2) .fi-ta-record-checkbox")
        ->assertChecked("{$featured} tbody tr:nth-child(2) .fi-ta-record-checkbox")
        ->assertNotChecked("{$featured} tbody tr:nth-child(1) .fi-ta-record-checkbox");

    // The disabled table select's records cannot be chosen.
    $page->assertAttribute('[id="form.locked"] tbody tr:first-child .fi-ta-record-checkbox', 'disabled', '');

    // The modal table select opens its table in a slide-over, searched there, and shows the chosen record's badge.
    $page->click('[id="form.related"] button')
        ->assertSee('Related posts')
        ->type('.fi-modal .fi-ta-search-field input', 'del')
        ->assertSeeIn('.fi-modal', 'Delta')
        ->assertDontSeeIn('.fi-modal tbody', 'Alpha')
        ->click('.fi-modal tbody tr:first-child .fi-ta-record-checkbox')
        ->click('.fi-modal-footer-actions button[type="submit"]')
        ->assertSeeIn('[id="form.related"] .fi-badge', 'Delta')
        ->screenshot(filename: $panel === 'react' ? 'inertia-table-select' : 'inertia-vue-table-select');

    $page->click('.fi-sc-actions button[type="submit"]')
        ->assertSee('Saved selection')
        ->assertSee('"posts":[' . $this->posts[2]->getKey() . ',' . $this->posts[0]->getKey() . ']')
        ->assertSee('"featured":' . $this->posts[1]->getKey())
        ->assertSee('"related":[' . $this->posts[3]->getKey() . ']')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue'])->group('browser');
