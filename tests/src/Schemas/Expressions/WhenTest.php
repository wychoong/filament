<?php

use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Group;
use Filament\Schemas\Expressions\When;
use Filament\Schemas\Schema;
use Filament\Support\RawJs;
use Filament\Tests\Fixtures\Enums\StringBackedEnum;
use Filament\Tests\Fixtures\Livewire\Livewire;
use Filament\Tests\TestCase;

uses(TestCase::class);
/**
 * @param  array<string, mixed>  $state
 */
$makeWhenTestComponent = function (array $state, ?TextInput $component = null): TextInput {
    $component ??= TextInput::make('subject');
    Schema::make(Livewire::make())
        ->statePath('data')
        ->components([$component, TextInput::make('type'), TextInput::make('rating'), TextInput::make('tags')])
        ->fill($state);

    return $component;
};

it('evaluates field conditions on the server', function (When $condition, array $state, bool $isSatisfied) use ($makeWhenTestComponent): void {
    expect($condition->isSatisfiedFor($makeWhenTestComponent($state)))->toBe($isSatisfied);
})->with([
    '`is` with an equal value' => [fn (): When => When::field('type')->is('company'), ['type' => 'company'], true],
    '`is` with another value' => [fn (): When => When::field('type')->is('company'), ['type' => 'person'], false],
    '`is` with a number and a numeric string' => [fn (): When => When::field('rating')->is(5), ['rating' => '5'], true],
    '`is` with an enum' => [fn (): When => When::field('type')->is(StringBackedEnum::One), ['type' => 'one'], true],
    '`isNot`' => [fn (): When => When::field('type')->isNot('company'), ['type' => 'person'], true],
    '`in`' => [fn (): When => When::field('type')->in(['company', 'charity']), ['type' => 'charity'], true],
    '`notIn`' => [fn (): When => When::field('type')->notIn(['company', 'charity']), ['type' => 'charity'], false],
    '`filled` with text' => [fn (): When => When::field('type')->filled(), ['type' => 'company'], true],
    '`filled` with an empty string' => [fn (): When => When::field('type')->filled(), ['type' => ''], false],
    '`blank` with null' => [fn (): When => When::field('type')->blank(), ['type' => null], true],
    '`truthy`' => [fn (): When => When::field('type')->truthy(), ['type' => '1'], true],
    '`falsy`' => [fn (): When => When::field('type')->falsy(), ['type' => '0'], true],
    '`gt`' => [fn (): When => When::field('rating')->gt(5), ['rating' => 6], true],
    '`gte` with an equal value' => [fn (): When => When::field('rating')->gte(5), ['rating' => 5], true],
    '`lt`' => [fn (): When => When::field('rating')->lt(5), ['rating' => 6], false],
    '`lte` with a numeric string' => [fn (): When => When::field('rating')->lte(10), ['rating' => '9'], true],
]);

it('combines conditions', function (When $condition, bool $isSatisfied) use ($makeWhenTestComponent): void {
    expect($condition->isSatisfiedFor($makeWhenTestComponent(['type' => 'company', 'rating' => 7])))->toBe($isSatisfied);
})->with([
    '`all` that all hold' => [fn (): When => When::all(When::field('type')->is('company'), When::field('rating')->gt(5)), true],
    '`all` with one that does not hold' => [fn (): When => When::all(When::field('type')->is('company'), When::field('rating')->gt(8)), false],
    '`any` with one that holds' => [fn (): When => When::any(When::field('type')->is('person'), When::field('rating')->gt(5)), true],
    '`and`' => [fn (): When => When::field('type')->is('company')->and(When::field('rating')->lt(5)), false],
    '`or`' => [fn (): When => When::field('type')->is('person')->or(When::field('rating')->lt(8)), true],
    '`not`' => [fn (): When => When::field('type')->is('company')->not(), false],
]);

it('serialises a condition with field paths resolved to absolute state paths', function () use ($makeWhenTestComponent): void {
    $component = $makeWhenTestComponent(['type' => 'company']);

    expect(When::all(When::field('type')->in(['company', StringBackedEnum::Two]), When::field('rating')->gt(5)->not())->toFrontendArray($component))
        ->toBe([
            'type' => 'and',
            'conditions' => [
                ['type' => 'in', 'field' => 'data.type', 'values' => ['company', 'two']],
                ['type' => 'not', 'condition' => ['type' => 'gt', 'field' => 'data.rating', 'value' => 5]],
            ],
        ]);
});

it('hides a component on the server with a `When` condition, and sends the condition to the browser', function () use ($makeWhenTestComponent): void {
    $component = $makeWhenTestComponent(['type' => 'person'], TextInput::make('subject')->visible(When::field('type')->is('company')));

    expect($component)
        ->isHidden()->toBeTrue()
        ->isHiddenIgnoringClientConditions()->toBeFalse()
        ->and($component->toFrontendArray()['visibility'])->toBe(['type' => 'is', 'field' => 'data.type', 'value' => 'company']);

    $component = $makeWhenTestComponent(['type' => 'company'], TextInput::make('subject')->visible(When::field('type')->is('company')));

    expect($component->isHidden())->toBeFalse();
});

it('negates a `When` condition passed to `hidden()`', function () use ($makeWhenTestComponent): void {
    $component = $makeWhenTestComponent(['type' => 'company'], TextInput::make('subject')->hidden(When::field('type')->is('company')));

    expect($component)
        ->isHidden()->toBeTrue()
        ->and($component->toFrontendArray()['visibility'])->toBe([
            'type' => 'not',
            'condition' => ['type' => 'is', 'field' => 'data.type', 'value' => 'company'],
        ]);
});

it('sends a `RawJs` visibility condition as JavaScript without hiding the component on the server', function () use ($makeWhenTestComponent): void {
    $component = $makeWhenTestComponent(['type' => 'person'], TextInput::make('subject')->visible(RawJs::make('$get(\'type\') === \'company\'')));

    expect($component)
        ->isHidden()->toBeFalse()
        ->and($component->toFrontendArray()['visibility'])->toMatchArray([
            'type' => 'js',
            'expression' => '$get(\'type\') === \'company\'',
            'statePath' => 'data.subject',
        ]);
});

it('disables a component on the server with a `When` condition, and sends the condition to the browser', function () use ($makeWhenTestComponent): void {
    $component = $makeWhenTestComponent(['type' => 'company'], TextInput::make('subject')->disabled(When::field('type')->is('company')));

    expect($component)
        ->isDisabled()->toBeTrue()
        ->and($component->toFrontendArray()['props']['disabledWhen'])->toBe(['type' => 'is', 'field' => 'data.type', 'value' => 'company']);
});

it('does not dehydrate a field hidden by a `When` condition', function (): void {
    $component = TextInput::make('subject')->visible(When::field('type')->is('company'));

    Schema::make($livewire = Livewire::make())
        ->statePath('data')
        ->components([Group::make([$component]), TextInput::make('type')])
        ->fill(['type' => 'person', 'subject' => 'Hidden']);

    expect($component->getContainer()->getParentComponent()->getContainer()->getState())->toBe(['type' => 'person']);
});
