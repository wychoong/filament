<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

/**
 * @return array<string, mixed>
 */
function findReactivityField(array $page, string $statePath): array
{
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

it('sends a field hidden by a `When` condition, with the condition for the browser', function (): void {
    $page = $this->get('/react/reactivity')->assertOk()->viewData('page');

    expect(findReactivityField($page, 'data.company_name')['visibility'])
        ->toBe(['type' => 'is', 'field' => 'data.type', 'value' => 'company']);
});

it('sends a field with a `RawJs` visibility condition as JavaScript', function (): void {
    $page = $this->get('/react/reactivity')->assertOk()->viewData('page');

    expect(findReactivityField($page, 'data.vat_number')['visibility'])
        ->toMatchArray([
            'type' => 'js',
            'expression' => "\$get('type') === 'company'",
        ]);
});

it('sends a `When` disabled condition', function (): void {
    $page = $this->get('/react/reactivity')->assertOk()->viewData('page');

    $nickname = findReactivityField($page, 'data.nickname');

    expect($nickname['props']['disabledWhen'])
        ->toBe(['type' => 'is', 'field' => 'data.type', 'value' => 'company'])
        ->and($nickname['props']['isDisabled'])->toBeFalse();
});

it('injects the page into closures as `$host` and `$inertia`, but not as `$livewire`', function (): void {
    $page = $this->get('/react/reactivity')->assertOk()->viewData('page');

    expect(findReactivityField($page, 'data.slug')['schemas']['below_content']['components'][0]['props']['content'])
        ->toBe('host / inertia / no livewire');
});

it('does not validate a field hidden by a `When` condition', function (): void {
    $this->post('/react/reactivity', [
        '_method_name' => 'save',
        '_state' => ['data' => ['type' => 'person', 'company_name' => null]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Saved person')
            ->etc());
});

it('validates a field shown by a `When` condition', function (): void {
    $this->post('/react/reactivity', [
        '_method_name' => 'save',
        '_state' => ['data' => ['type' => 'company', 'company_name' => null]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => collect($errors)->all() === ['data.company_name' => 'The company name field is required.'])
            ->etc());
});

it('runs `afterStateUpdated()` with the old state when a live field changes', function (): void {
    $this->post('/react/reactivity', [
        '_updated' => 'data.title',
        '_old' => 'Old title',
        '_state' => ['data' => ['type' => 'person', 'title' => 'New title']],
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.state.data.title', 'New title')
            ->where('page.state.data.slug', 'new-title')
            ->where('page.state.data.previous_title', 'Old title')
            ->etc());
});

it('evaluates options again with the updated state', function (): void {
    $response = $this->post('/react/reactivity', [
        '_updated' => 'data.country',
        '_old' => 'fr',
        '_state' => ['data' => ['type' => 'person', 'country' => 'jp']],
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertOk();

    expect(collect(findReactivityField($response->viewData('page'), 'data.city')['props']['options'])->pluck('value')->all())
        ->toBe(['tokyo', 'osaka']);
});

it('refuses to update a path that is not schema state', function (): void {
    $this->post('/react/reactivity', [
        '_updated' => 'heading',
        '_old' => null,
        '_state' => [],
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertForbidden();
});

it('shows, hides and disables fields in the browser without a request, and runs live updates', function (string $panel): void {
    Artisan::call('filament:assets');

    visit("/{$panel}/reactivity")
        ->assertSee('Reactivity')
        ->assertMissing('[id="form.company_name"]')
        ->assertMissing('[id="form.vat_number"]')
        ->assertEnabled('[id="form.nickname"]')
        ->select('[id="form.type"]', 'company')
        ->assertVisible('[id="form.company_name"]')
        ->assertVisible('[id="form.vat_number"]')
        ->assertDisabled('[id="form.nickname"]')
        ->type('[id="form.title"]', 'Hello World')
        ->click('[id="form.slug"]')
        ->assertValue('[id="form.slug"]', 'hello-world')
        ->select('[id="form.country"]', 'jp')
        ->select('[id="form.city"]', 'tokyo')
        ->assertValue('[id="form.city"]', 'tokyo')
        ->type('[id="form.company_name"]', 'Acme')
        ->click('Save')
        ->assertSee('Saved Acme')
        ->assertValue('[id="form.slug"]', 'hello-world')
        ->assertNoJavaScriptErrors()
        ->screenshot(filename: "inertia-{$panel}-reactivity");
})->with(['react', 'vue']);
