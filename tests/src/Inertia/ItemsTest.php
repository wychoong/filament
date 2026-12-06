<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\ActionRequests;
use Filament\Tests\Inertia\BrowserPointer;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    // The monorepo's autoloader does not load the forms package's helpers (the package's own Composer file does).
    require_once __DIR__ . '/../../../packages/forms/src/helpers.php';

    $this->actingAs(User::factory()->create());
});

/**
 * @return array<string, mixed>
 */
function itemsPage(): array
{
    return test()->get('/react/items')->assertOk()->viewData('page')['props']['page'];
}

/**
 * @return array<string, mixed>
 */
function findItemsPageField(array $page, string $statePath): array
{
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

    return $find($page['content']) ?? throw new Exception("The [{$statePath}] field was not sent.");
}

it('serialises repeater items with their labels, actions and schemas', function (): void {
    $page = itemsPage();
    $members = findItemsPageField($page, 'data.members');
    $keys = array_keys($page['state']['data']['members']);

    expect($members['type'])->toBe('filament-forms::components.repeater.index')
        ->and($members['props']['layout'])->toBe('index')
        ->and(collect($members['props']['items'])->pluck('label')->all())->toBe(['Dan', 'Zep'])
        ->and(collect($members['props']['items'])->pluck('key')->all())->toBe($keys)
        ->and($members['props']['items'][0]['deleteAction']['mount'])->toBe(['name' => 'delete', 'arguments' => ['item' => $keys[0]], 'context' => ['schemaComponent' => 'form.members']])
        ->and($members['props']['items'][0]['cloneAction']['name'])->toBe('clone')
        ->and($members['props']['items'][0]['moveUpAction']['isDisabled'])->toBeTrue()
        ->and($members['props']['items'][1]['moveDownAction']['isDisabled'])->toBeTrue()
        ->and($members['props']['isCollapsible'])->toBeTrue()
        ->and($members['props']['addAction']['name'])->toBe('add')
        ->and(array_keys($members['schemas']))->toBe($keys);

    // Fields in items have the item's state path, and nested repeaters theirs.
    expect(findItemsPageField($page, "data.members.{$keys[0]}.name")['type'])->toBe('filament-forms::components.text-input')
        ->and(findItemsPageField($page, "data.members.{$keys[0]}.pets")['type'])->toBe('filament-forms::components.repeater.simple');

    $prices = findItemsPageField($page, 'data.prices');

    expect($prices['type'])->toBe('filament-forms::components.repeater.table')
        ->and(collect($prices['props']['tableColumns'])->pluck('label')->all())->toBe(['Label', 'Amount'])
        ->and($prices['props']['tableColumns'][1]['isMarkedAsRequired'])->toBeTrue()
        ->and(collect($prices['props']['items'][0]['cells'])->pluck('isHidden')->all())->toBe([false, false]);

    $content = findItemsPageField($page, 'data.content');

    expect($content['type'])->toBe('filament-forms::components.builder')
        ->and($content['props']['items'][0])->toMatchArray(['block' => 'heading', 'label' => 'Heading', 'number' => 1])
        ->and(collect($content['props']['blockPicker']['blocks'])->pluck('name')->all())->toBe(['heading', 'paragraph']);
});

it('adds, clones, moves, reorders and deletes repeater items through their actions', function (): void {
    $page = itemsPage();
    $state = $page['state'];
    $keys = array_keys($state['data']['members']);
    $context = ['schemaComponent' => 'form.members'];

    $response = ActionRequests::run('/react/items', ['name' => 'add', 'context' => $context], ['_state' => $state])->assertOk();
    $newState = $response->viewData('page')['props']['page']['state']['data']['members'];

    expect($newState)->toHaveCount(3)
        ->and(array_slice(array_keys($newState), 0, 2))->toBe($keys);

    // The maximum is three items.
    $response = ActionRequests::run('/react/items', ['name' => 'add', 'context' => $context], ['_state' => ['data' => [...$state['data'], 'members' => $newState]]])->assertOk();

    expect($response->viewData('page')['props']['page']['state']['data']['members'])->toHaveCount(3);

    $response = ActionRequests::run('/react/items', ['name' => 'clone', 'context' => $context, 'arguments' => ['item' => $keys[0]]], ['_state' => $state])->assertOk();

    expect(collect($response->viewData('page')['props']['page']['state']['data']['members'])->pluck('name')->all())->toBe(['Dan', 'Zep', 'Dan']);

    $response = ActionRequests::run('/react/items', ['name' => 'moveDown', 'context' => $context, 'arguments' => ['item' => $keys[0]]], ['_state' => $state])->assertOk();

    expect(array_keys($response->viewData('page')['props']['page']['state']['data']['members']))->toBe([$keys[1], $keys[0]]);

    $response = ActionRequests::run('/react/items', ['name' => 'reorder', 'context' => $context, 'arguments' => ['items' => [$keys[1], $keys[0]]]], ['_state' => $state])->assertOk();

    expect(array_keys($response->viewData('page')['props']['page']['state']['data']['members']))->toBe([$keys[1], $keys[0]]);

    $response = ActionRequests::run('/react/items', ['name' => 'delete', 'context' => $context, 'arguments' => ['item' => $keys[1]]], ['_state' => $state])->assertOk();

    expect(array_keys($response->viewData('page')['props']['page']['state']['data']['members']))->toBe([$keys[0]]);
});

it('refuses a reorder that names items the repeater does not have', function (): void {
    $state = itemsPage()['state'];
    $keys = array_keys($state['data']['members']);

    $response = ActionRequests::run('/react/items', ['name' => 'reorder', 'context' => ['schemaComponent' => 'form.members'], 'arguments' => ['items' => [$keys[1], 'forged']]], ['_state' => $state])->assertOk();

    expect(array_keys($response->viewData('page')['props']['page']['state']['data']['members']))->toBe($keys);
});

it('adds a builder block through the add action', function (): void {
    $state = itemsPage()['state'];

    $response = ActionRequests::run('/react/items', ['name' => 'add', 'context' => ['schemaComponent' => 'form.content'], 'arguments' => ['block' => 'paragraph']], ['_state' => $state])->assertOk();

    expect(collect($response->viewData('page')['props']['page']['state']['data']['content'])->pluck('type')->all())->toBe(['heading', 'paragraph']);
});

it('validates nested item fields with their item state paths', function (): void {
    $state = itemsPage()['state'];
    $keys = array_keys($state['data']['members']);
    $state['data']['members'][$keys[1]]['name'] = '';

    $this->post('/react/items', ['_method_name' => 'save', '_state' => $state], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => filled($errors["data.members.{$keys[1]}.name"] ?? null))
            ->etc());
});

it('adds, edits, clones, collapses and deletes items in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    visit("/{$panel}/items")
        ->assertSee('Dan')
        ->assertSee('Zep')
        ->click('[id="form.members"] > .fi-fo-repeater-add button')
        ->assertCount('[id="form.members"] > .fi-fo-repeater-items > .fi-fo-repeater-item', 3)
        ->type('[id="form.members"] > .fi-fo-repeater-items > .fi-fo-repeater-item:nth-child(3) input[id$=".name"]', 'Alex')
        ->click('[id="form.members"] > .fi-fo-repeater-items > .fi-fo-repeater-item:first-child .fi-fo-repeater-item-header-label')
        ->assertMissing('[id="form.members"] > .fi-fo-repeater-items > .fi-fo-repeater-item:first-child input[id$=".name"]')
        ->click('[id="form.emails"] > .fi-fo-simple-repeater-add button')
        ->assertCount('[id="form.emails"] .fi-fo-simple-repeater-item', 2)
        ->click('.fi-fo-table-repeater-add button')
        ->assertCount('.fi-fo-table-repeater tbody tr', 2)
        ->click('.fi-fo-builder-block-picker > .fi-dropdown-trigger button')
        ->click('.fi-fo-builder-block-picker .fi-dropdown-list-item:has-text("Paragraph")')
        ->assertCount('.fi-fo-builder-item', 2)
        ->assertSee('Paragraph 2')
        ->screenshot(filename: 'inertia-items', fullPage: true)
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue'])->group('browser');

it('reorders repeater items by dragging the handle and with the keyboard in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $items = '[id="form.members"] > .fi-fo-repeater-items > .fi-fo-repeater-item';
    $labels = "Array.from(document.querySelectorAll('{$items} .fi-fo-repeater-item-header-label')).map((label) => label.textContent.trim()).join(',')";

    $page = visit("/{$panel}/items")
        ->assertSee('Zep')
        ->assertPresent("{$items} [aria-roledescription=\"sortable\"]")
        ->assertScript($labels, 'Dan,Zep');

    BrowserPointer::drag($page, "{$items}:nth-child(2) [aria-roledescription=\"sortable\"]", "{$items}:nth-child(1) .fi-fo-repeater-item-header", offsetY: -10);

    $page->assertScript($labels, 'Zep,Dan');

    // The handle's button picks the item up with Space, the arrow keys move it, and Space drops it.
    $page->keys("{$items}:nth-child(2) [aria-roledescription=\"sortable\"]", ['Space'])
        ->wait(0.5)
        ->keys("{$items}:nth-child(2) [aria-roledescription=\"sortable\"]", ['ArrowUp'])
        ->wait(0.5)
        ->keys("{$items}:nth-child(2) [aria-roledescription=\"sortable\"]", ['Space'])
        ->wait(0.5)
        ->assertScript($labels, 'Dan,Zep')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue'])->group('browser');
