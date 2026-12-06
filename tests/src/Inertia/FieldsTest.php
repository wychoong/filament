<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\ActionRequests;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

/**
 * @return array<string, mixed>
 */
function findFieldsPageField(string $statePath): array
{
    $page = test()->get('/react/fields')->assertOk()->viewData('page');

    $find = function (array $schema) use (&$find, $statePath): ?array {
        foreach ($schema['components'] ?? [] as $component) {
            if (($component['statePath'] ?? null) === $statePath) {
                return $component;
            }

            foreach ($component['schemas'] ?? [] as $childSchema) {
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
 * @param  array<string, mixed>  $arguments
 */
function callFieldsPageComponentMethod(string $componentKey, string $method, array $arguments = [], array $state = []): TestResponse
{
    return test()->postJson('/react/fields', [
        '_component' => $componentKey,
        '_componentMethod' => $method,
        '_arguments' => $arguments,
        '_state' => ['data' => $state],
    ], [PageController::ENDPOINT_HEADER => 'component']);
}

it('serialises choice fields with their options, descriptions, grids and colours', function (): void {
    $radio = findFieldsPageField('data.status');

    expect($radio['type'])->toBe('filament-forms::components.radio')
        ->and($radio['props']['options'][0])->toMatchArray(['value' => 'draft', 'label' => 'Draft', 'description' => 'Only you can see it.'])
        ->and($radio['props']['isInline'])->toBeTrue();

    $checkboxList = findFieldsPageField('data.tags');

    expect($checkboxList['props']['isSearchable'])->toBeTrue()
        ->and($checkboxList['props']['selectAllAction']['name'])->toBe('selectAll')
        ->and($checkboxList['props']['deselectAllAction']['name'])->toBe('deselectAll')
        ->and($checkboxList['props']['gridAttributes']['class'])->toContain('fi-grid');

    $toggleButtons = findFieldsPageField('data.priority');

    expect($toggleButtons['type'])->toBe('filament-forms::components.toggle-buttons.index')
        ->and($toggleButtons['props']['options'][2]['class'])->toContain('fi-btn')->toContain('fi-color-danger')
        ->and($toggleButtons['props']['options'][2]['icon'])->not->toBeNull();

    expect(findFieldsPageField('data.size')['type'])->toBe('filament-forms::components.toggle-buttons.grouped')
        ->and(findFieldsPageField('data.size')['props']['isGrouped'])->toBeTrue();
});

it('serialises text input extras, affix actions and hints', function (): void {
    $name = findFieldsPageField('data.name');

    expect(collect($name['props']['suffixActions'])->pluck('clientAction')->all())->toBe(['copy'])
        ->and($name['props']['suffixActions'][0]['copyMessage'])->toBe('Name copied')
        ->and(collect($name['schemas']['after_label']['components'])->pluck('type')->all())
        ->toBe(['filament-schemas::components.text', 'Filament\Schemas\Components\Icon', 'filament::components.link'])
        ->and($name['schemas']['after_label']['components'][1]['props']['tooltip'])->toBe('Shown on your profile');

    $password = findFieldsPageField('data.password');

    expect($password['props']['isPasswordRevealable'])->toBeTrue()
        ->and(collect($password['props']['suffixActions'])->pluck('clientAction')->all())->toBe(['showPassword', 'hidePassword']);

    expect(findFieldsPageField('data.phone')['props']['mask'])->toBe('(999) 999-9999');

    $slug = findFieldsPageField('data.slug');

    expect($slug['props']['hasInlineLabel'])->toBeTrue()
        ->and($slug['props']['suffixActions'][0]['mount']['context'])->toHaveKey('schemaComponent');
});

it('serialises the other simple fields with the configuration of their Alpine components', function (): void {
    expect(findFieldsPageField('data.rating')['props'])->toMatchArray(['minValue' => 0, 'maxValue' => 100, 'step' => 10, 'tooltips' => true, 'hasTooltips' => true])
        ->and(findFieldsPageField('data.keywords')['props'])->toMatchArray(['suggestions' => ['filament', 'inertia'], 'splitKeys' => ['Tab', ',']])
        ->and(findFieldsPageField('data.meta')['props']['isReorderable'])->toBeTrue()
        ->and(findFieldsPageField('data.meta')['props']['addAction']['name'])->toBe('add')
        ->and(findFieldsPageField('data.color')['props']['format'])->toBe('hex')
        ->and(findFieldsPageField('data.secret')['type'])->toBe('filament-forms::components.hidden');

    $publishedAt = findFieldsPageField('data.published_at');

    expect($publishedAt['props'])->toMatchArray([
        'isNative' => false,
        'minDate' => '2026-12-01 00:00:00',
        'disabledDates' => ['2026-12-25'],
        'displayFormat' => 'DD/MM/YYYY HH:mm',
        'firstDayOfWeek' => 1,
    ]);
});

it('sends select options with their groups and the labels of the current state', function (): void {
    $country = findFieldsPageField('data.country');

    expect($country['props']['isNative'])->toBeFalse()
        ->and($country['props']['options'][2])->toMatchArray(['value' => 'jp', 'label' => 'Japan', 'group' => 'Asia'])
        ->and((array) $country['props']['optionLabels'])->toBe(['fr' => 'France']);

    expect((array) findFieldsPageField('data.languages')['props']['optionLabels'])->toBe(['en' => 'English'])
        ->and(findFieldsPageField('data.languages')['props']['maxItems'])->toBe(2);

    $author = findFieldsPageField('data.author');

    expect($author['props']['hasDynamicSearchResults'])->toBeTrue()
        ->and($author['props']['options'])->toBe([])
        ->and((array) $author['props']['optionLabels'])->toBe(['zep' => 'Zep Fietje'])
        ->and($author['props']['suffixActions'][0]['name'])->toBe('createOption');
});

it('searches and labels select options through the component endpoint', function (): void {
    $key = findFieldsPageField('data.author')['key'];

    callFieldsPageComponentMethod($key, 'getSearchResultsForJs', ['search' => 'har'])
        ->assertOk()
        ->assertJsonPath('result', [['label' => 'Dan Harrin', 'value' => 'dan', 'isDisabled' => false]]);

    callFieldsPageComponentMethod($key, 'getOptionLabel', ['withDefault' => false], ['author' => 'alex'])
        ->assertOk()
        ->assertJsonPath('result', 'Alex Six');
});

it('refuses component methods that are not exposed, unknown components and malformed requests', function (): void {
    $key = findFieldsPageField('data.author')['key'];

    callFieldsPageComponentMethod($key, 'getOptions')->assertForbidden();
    callFieldsPageComponentMethod($key, 'getRelationship')->assertForbidden();
    callFieldsPageComponentMethod('form.data.missing', 'getSearchResultsForJs', ['search' => 'a'])->assertNotFound();

    test()->postJson('/react/fields', ['_component' => $key], [PageController::ENDPOINT_HEADER => 'component'])
        ->assertStatus(400);
});

it('refuses the component endpoint to guests', function (): void {
    auth()->logout();

    test()->postJson('/react/fields', ['_component' => 'form.data.author', '_componentMethod' => 'getSearchResultsForJs'], [PageController::ENDPOINT_HEADER => 'component'])
        ->assertUnauthorized();
});

it('creates a select option through its suffix action', function (): void {
    $action = findFieldsPageField('data.author')['props']['suffixActions'][0]['mount'];

    ActionRequests::open('/react/fields', [...$action, 'data' => []], ['_state' => ['data' => ['author' => null]]])
        ->assertOk()
        ->assertJsonPath('props.actions.modals.0.name', 'createOption');

    ActionRequests::run('/react/fields', [...$action, 'data' => ['name' => 'Taylor Otwell']], ['_state' => ['data' => ['author' => null]]])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.state.data.author', 'taylor-otwell')
            ->etc());
});

it('saves every field', function (): void {
    $this->post('/react/fields', [
        '_method_name' => 'save',
        '_state' => ['data' => [
            'name' => 'Grace',
            'status' => 'published',
            'tags' => ['php', 'react'],
            'priority' => 'high',
            'size' => 'm',
            'rating' => 70,
            'keywords' => ['a', 'b'],
            'meta' => [['key' => 'k', 'value' => 'v']],
            'color' => '#00ff00',
            'country' => 'jp',
            'languages' => ['en', 'fr'],
            'author' => 'dan',
            'published_at' => '2026-12-11 10:00:00',
            'secret' => 'hidden-value',
        ]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', [])
            ->where('filament.notifications.0.title.html', 'Saved')
            ->etc());
});

it('validates select limits on the server', function (): void {
    $this->post('/react/fields', [
        '_method_name' => 'save',
        '_state' => ['data' => ['name' => 'Grace', 'rating' => 10, 'languages' => ['en', 'fr', 'ja'], 'country' => 'xx']],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => filled($errors['data.languages'] ?? null) && filled($errors['data.country'] ?? null))
            ->etc());
});

it('edits every simple and choice field in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $page = visit("/{$panel}/fields")
        ->assertSee('Your full name')
        ->click('Suggest')
        ->assertValue('[id="form.name"]', 'Grace Hopper')
        ->click('[id="form.slug"] ~ * button, .fi-fo-field:has([id="form.slug"]) .fi-input-wrp-actions button')
        ->assertValue('[id="form.slug"]', 'grace-hopper')
        ->type('[id="form.password"]', 'secret')
        ->assertAttribute('[id="form.password"]', 'type', 'password')
        ->click('.fi-fo-field:has([id="form.password"]) .fi-input-wrp-actions button')
        ->assertAttribute('[id="form.password"]', 'type', 'text')
        ->type('[id="form.phone"]', '5551234567')
        ->assertValue('[id="form.phone"]', '(555) 123-4567')
        ->type('.fi-fo-checkbox-list input[type="search"]', 'rea')
        ->assertDontSeeIn('.fi-fo-checkbox-list-options', 'Laravel')
        ->click('Select all')
        ->click('High')
        ->type('[id="form.keywords"]', 'vue,')
        ->assertSeeIn('.fi-fo-tags-input-tags-ctn', 'vue')
        ->type('.fi-fo-key-value-table tbody tr:first-child td:nth-child(3) input', 'red')
        ->click('[id="form.country"]')
        ->type('.fi-fo-field:has([id="form.country"]) .fi-select-input-search-ctn input', 'jap')
        ->click('.fi-fo-field:has([id="form.country"]) .fi-select-input-option:has-text("Japan")')
        ->assertSeeIn('.fi-fo-field:has([id="form.country"]) .fi-select-input-value-label', 'Japan')
        ->click('[id="form.author"]')
        ->type('.fi-fo-field:has([id="form.author"]) .fi-select-input-search-ctn input', 'har')
        ->click('.fi-fo-field:has([id="form.author"]) .fi-select-input-option:has-text("Dan Harrin")')
        ->assertSeeIn('.fi-fo-field:has([id="form.author"]) .fi-select-input-value-label', 'Dan Harrin')
        ->click('[id="form.published_at"]')
        ->click('.fi-fo-date-time-picker-calendar-day:has-text("15")')
        ->assertValue('[id="form.published_at"]', '15/12/2026 14:30')
        ->screenshot(filename: "inertia-fields-{$panel}");

    $page->click('Save')
        ->assertSee('Saved')
        ->assertSee('"slug":"grace-hopper"')
        ->assertSee('"phone":"(555) 123-4567"')
        ->assertSee('"priority":"high"')
        ->assertSee('"country":"jp"')
        ->assertSee('"author":"dan"')
        ->assertSee('"published_at":"2026-12-15 14:30:00"')
        ->assertSee('"keywords":["laravel","vue"]')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue'])->group('browser');

it('reorders key-value rows from the handle with the keyboard in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $rows = '.fi-fo-key-value-table tbody tr';
    $keys = "Array.from(document.querySelectorAll('{$rows} td:nth-child(2) input')).map((input) => input.value).join(',')";

    $page = visit("/{$panel}/fields")
        ->type("{$rows}:first-child td:nth-child(2) input", 'first')
        ->click('.fi-fo-key-value-add-action-ctn button')
        ->type("{$rows}:nth-child(2) td:nth-child(2) input", 'second')
        ->assertScript($keys, 'first,second')
        ->assertPresent("{$rows}:nth-child(2) .fi-fo-key-value-table-row-sortable-handle [aria-roledescription=\"sortable\"]");

    $handle = "{$rows}:nth-child(2) .fi-fo-key-value-table-row-sortable-handle [aria-roledescription=\"sortable\"]";

    $page->keys($handle, ['Space'])
        ->wait(0.5)
        ->keys($handle, ['ArrowUp'])
        ->wait(0.5)
        ->keys($handle, ['Space'])
        ->wait(0.5)
        ->assertScript($keys, 'second,first')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue'])->group('browser');
