<?php

use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

/**
 * @return array<int, array<string, mixed>>
 */
function layoutPageComponents(string $url = '/react/layout'): array
{
    $page = test()->get($url)->assertOk()->viewData('page');

    $components = [];

    $walk = function (array $schema) use (&$walk, &$components): void {
        foreach ($schema['components'] ?? [] as $component) {
            $components[] = $component;

            foreach ($component['schemas'] ?? [] as $childSchema) {
                $walk($childSchema);
            }
        }
    };

    $walk($page['props']['page']['content']);

    return $components;
}

/**
 * @return array<string, mixed>
 */
function findLayoutPageComponent(string $type): array
{
    return collect(layoutPageComponents())->firstWhere('type', $type) ?? throw new Exception("No [{$type}] component was sent.");
}

function nextWizardStep(string $wizardKey, int $index, string $stepKey, array $state): TestResponse
{
    return test()->postJson('/react/layout', [
        '_component' => $wizardKey,
        '_componentMethod' => 'nextStep',
        '_arguments' => ['currentStepIndex' => $index, 'currentStepKey' => $stepKey],
        '_state' => ['data' => $state],
    ], [PageController::ENDPOINT_HEADER => 'component']);
}

it('serialises every layout component as data', function (): void {
    expect(findLayoutPageComponent('filament-schemas::components.callout')['props'])
        ->toMatchArray(['heading' => 'Heads up', 'description' => 'This page shows every layout component.'])
        ->and(findLayoutPageComponent('filament-schemas::components.callout')['props']['class'])->toContain('fi-callout')->toContain('fi-color-info')
        ->and(findLayoutPageComponent('filament-schemas::components.callout')['schemas']['footer']['components'][0]['name'])->toBe('learnMore')
        ->and(findLayoutPageComponent('filament-schemas::components.fieldset')['props'])->toMatchArray(['label' => 'Address', 'isContained' => true])
        ->and(findLayoutPageComponent('filament-schemas::components.flex')['props']['growable'])->toBe([true, false])
        ->and(findLayoutPageComponent('filament-schemas::components.fused-group')['props']['errorStatePaths'])->toBe(['data.amount', 'data.currency'])
        ->and(findLayoutPageComponent('filament-schemas::components.empty-state')['props'])->toMatchArray(['heading' => 'No projects', 'headingTag' => 'h2'])
        ->and(findLayoutPageComponent('filament-schemas::components.image')['props'])->toMatchArray(['url' => 'https://filamentphp.com/favicon.ico', 'alt' => 'Filament logo', 'tooltip' => 'Logo'])
        ->and(findLayoutPageComponent('filament-schemas::components.image')['props']['style'])->toContain('height: 2rem')
        ->and(findLayoutPageComponent('filament-schemas::components.unordered-list')['props']['class'])->toContain('fi-sc-unordered-list')
        ->and(findLayoutPageComponent('Filament\Schemas\Components\Html')['props']['content'])->toBe(['html' => '<strong class="fixture-html">Bold HTML</strong>']);

    $wizard = findLayoutPageComponent('filament-schemas::components.wizard');

    expect($wizard['props'])->toMatchArray(['startStep' => 1, 'isStepPersistedInQueryString' => true, 'stepQueryStringKey' => 'step'])
        ->and($wizard['props']['nextAction']['name'])->toBe('next')
        ->and(collect($wizard['schemas']['default']['components'])->pluck('type')->unique()->all())->toBe(['filament-schemas::components.wizard.step'])
        ->and($wizard['schemas']['default']['components'][0]['props'])->toMatchArray(['label' => 'Account', 'description' => 'Who you are']);
});

it('starts a wizard on the step named in the query string', function (): void {
    $wizard = collect(layoutPageComponents())->firstWhere('type', 'filament-schemas::components.wizard');
    $stepKey = $wizard['schemas']['default']['components'][1]['props']['stepKey'];

    expect(collect(layoutPageComponents('/react/layout?step=' . urlencode($stepKey)))->firstWhere('type', 'filament-schemas::components.wizard')['props']['startStep'])
        ->toBe(2);
});

it('validates a wizard step on the server before moving to the next one', function (): void {
    $wizard = findLayoutPageComponent('filament-schemas::components.wizard');
    $steps = collect($wizard['schemas']['default']['components'])->pluck('props.stepKey')->all();

    nextWizardStep($wizard['key'], 0, $steps[0], ['email' => 'not an email'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['data.email'], 'errors');

    nextWizardStep($wizard['key'], 0, $steps[0], ['email' => 'dan@example.com'])
        ->assertOk()
        ->assertJsonPath('events.0.name', 'next-wizard-step')
        ->assertJsonPath('events.0.parameters.step', $steps[1]);

    // A step key that does not match its index moves nowhere.
    nextWizardStep($wizard['key'], 0, $steps[1], ['email' => 'dan@example.com'])
        ->assertOk()
        ->assertJsonPath('events', []);
});

it('lays out every component and walks a wizard in the browser', function (): void {
    Artisan::call('filament:assets');

    visit('/react/layout')
        ->assertSee('Heads up')
        ->assertSee('Address')
        ->assertSee('No projects')
        ->assertSee('Second item')
        ->assertSeeIn('.fixture-html', 'Bold HTML')
        ->assertSee('Who you are')
        ->assertVisible('[id="form.email"]')
        ->click('.fi-sc-wizard-footer button:has-text("Next")')
        ->assertSee('The email field is required.')
        ->type('[id="form.email"]', 'dan@example.com')
        ->click('.fi-sc-wizard-footer button:has-text("Next")')
        ->assertVisible('[id="form.bio"]')
        ->assertMissing('[id="form.email"]')
        ->assertQueryStringHas('step')
        ->click('.fi-sc-wizard-footer button:has-text("Back")')
        ->assertVisible('[id="form.email"]')
        ->assertNoJavaScriptErrors()
        ->screenshot(filename: 'inertia-layout', fullPage: true);
})->group('browser');

it('lays out the callout, flex, fused group, empty state, image, list and HTML in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    // The Vue front end renders a placeholder for a component it does not have yet, instead of the server refusing.
    ComponentRegistry::checkViews(false);
    $this->beforeApplicationDestroyed(fn () => ComponentRegistry::checkViews(null));

    // The page's wizard is walked by the test above (React only until the Vue front end has the wizard), so console
    // errors are not asserted here: the Vue placeholder logs one for it.
    visit("/{$panel}/layout")
        ->assertSee('Heads up')
        ->assertPresent('.fi-callout')
        ->assertPresent('.fi-sc-flex')
        ->assertPresent('.fi-sc-fused-group')
        ->assertSee('Address')
        ->assertSee('No projects')
        ->assertPresent('.fi-sc-empty-state .fi-empty-state')
        ->assertSee('Second item')
        ->assertSeeIn('.fixture-html', 'Bold HTML')
        ->screenshot(filename: "inertia-layout-components-{$panel}", fullPage: true);
})->with(['react', 'vue'])->group('browser');
