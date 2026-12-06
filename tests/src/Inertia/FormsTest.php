<?php

use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

it('edits choice fields, selects, masks and a textarea, and saves them, in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    visit("/{$panel}/choices")
        ->assertSee('Choices')
        ->click('Pro')
        ->type('.fi-fo-checkbox-list input[type="search"]', 'rea')
        ->assertDontSeeIn('.fi-fo-checkbox-list-options', 'Laravel')
        ->click('Select all')
        ->click('High')
        ->click('[id="form.is_featured"]')
        ->assertAttribute('[id="form.is_featured"]', 'aria-checked', 'true')
        ->click('[id="form.country"]')
        ->type('.fi-fo-field:has([id="form.country"]) .fi-select-input-search-ctn input', 'jap')
        ->click('.fi-fo-field:has([id="form.country"]) .fi-select-input-option:has-text("Japan")')
        ->assertSeeIn('.fi-fo-field:has([id="form.country"]) .fi-select-input-value-label', 'Japan')
        ->click('[id="form.languages"]')
        ->click('.fi-fo-field:has([id="form.languages"]) .fi-select-input-option:has-text("English")')
        ->assertSeeIn('.fi-fo-field:has([id="form.languages"]) .fi-select-input-value-badges-ctn', 'English')
        ->click('.fi-fo-field:has([id="form.languages"]) .fi-select-input-option:has-text("French")')
        ->assertSeeIn('.fi-fo-field:has([id="form.languages"]) .fi-select-input-value-badges-ctn', 'French')
        ->click('.fi-header-heading')
        ->click('[id="form.author"]')
        ->type('.fi-fo-field:has([id="form.author"]) .fi-select-input-search-ctn input', 'zep')
        ->click('.fi-fo-field:has([id="form.author"]) .fi-select-input-option:has-text("Zep Fietje")')
        ->assertSeeIn('.fi-fo-field:has([id="form.author"]) .fi-select-input-value-label', 'Zep Fietje')
        ->type('[id="form.phone"]', '5551234567')
        ->assertValue('[id="form.phone"]', '(555) 123-4567')
        ->type('[id="form.notes"]', 'Hello')
        ->screenshot(filename: "inertia-{$panel}-choices")
        ->click('.fi-sc-form button[type="submit"]')
        ->assertSee('Saved')
        ->assertSee('"plan":"pro"')
        ->assertSee('"frameworks":["react"]')
        ->assertSee('"priority":"high"')
        ->assertSee('"is_featured":true')
        ->assertSee('"country":"jp"')
        ->assertSee('"languages":["en","fr"]')
        ->assertSee('"author":"zep"')
        ->assertSee('"phone":"(555) 123-4567"')
        ->assertSee('"notes":"Hello"')
        ->assertSee('"token":"abc"')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);
