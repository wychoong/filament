<?php

use Filament\Actions\Action;
use Filament\Support\Icons\Heroicon;
use Filament\Tests\Actions\TestCase;

uses(TestCase::class);

it('serialises a submit button with the classes of its Blade output', function (): void {
    $action = Action::make('save')
        ->submit('save')
        ->keyBindings(['mod+s']);

    expect($action->toFrontendArray())
        ->toMatchArray([
            'type' => Action::BUTTON_VIEW,
            'kind' => 'action',
            'name' => 'save',
            'view' => 'button',
            'label' => 'Save',
            'submit' => 'save',
            'method' => null,
            'url' => null,
            'keyBindings' => ['mod+s'],
        ])
        ->and($action->toFrontendArray()['attributes']['class'])
        ->toContain('fi-btn', 'fi-size-md', 'fi-color-primary');
});

it('serialises a link with a URL and an icon', function (): void {
    $action = Action::make('view')
        ->link()
        ->icon(Heroicon::Eye)
        ->url('https://example.com', shouldOpenInNewTab: true);

    expect($action->toFrontendArray())
        ->toMatchArray([
            'type' => Action::LINK_VIEW,
            'view' => 'link',
            'url' => 'https://example.com',
            'shouldOpenUrlInNewTab' => true,
        ])
        ->and($action->toFrontendArray()['icon'])->toBeString()
        ->and($action->toFrontendArray()['attributes']['class'])->toContain('fi-link');
});

it('does not send the URL of a disabled action', function (): void {
    $action = Action::make('view')
        ->url('https://example.com')
        ->disabled();

    expect($action->toFrontendArray())
        ->toMatchArray([
            'isDisabled' => true,
            'url' => null,
        ]);
});

it('sends the page method of an action that calls one', function (): void {
    expect(Action::make('createAnother')->action('createAnother')->toFrontendArray()['method'])->toBe('createAnother')
        ->and(Action::make('run')->action(fn () => null)->toFrontendArray()['method'])->toBeNull();
});
