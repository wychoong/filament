<?php

use Filament\Enums\FrontendFramework;
use Filament\Livewire\Drivers\LivewirePanelDriver;
use Filament\Panel;
use Filament\Tests\TestCase;

uses(TestCase::class);

it('uses Livewire by default when Livewire is installed', function (): void {
    $panel = Panel::make()->id('frontend-framework');

    expect($panel->getFrontendFramework())->toBe(FrontendFramework::Livewire)
        ->and($panel->usesInertia())->toBeFalse()
        ->and($panel->getFrontendDriver())->toBeInstanceOf(LivewirePanelDriver::class);
});

it('can be served with React', function (): void {
    $panel = Panel::make()->id('frontend-framework')->react();

    expect($panel->getFrontendFramework())->toBe(FrontendFramework::React)
        ->and($panel->usesInertia())->toBeTrue();
});

it('throws a clear exception when the driver a panel needs is not installed', function (): void {
    Panel::make()->id('frontend-framework')->react()->getFrontendDriver();
})->throws(LogicException::class, 'The [frontend-framework] panel needs the [inertia] front-end driver, which is not installed. Run `composer require filament/inertia`.');

it('can be served with Vue', function (): void {
    $panel = Panel::make()->id('frontend-framework')->vue();

    expect($panel->getFrontendFramework())->toBe(FrontendFramework::Vue)
        ->and($panel->usesInertia())->toBeTrue();
});

it('needs the Inertia driver for Vue', function (): void {
    Panel::make()->id('frontend-framework')->vue()->getFrontendDriver();
})->throws(LogicException::class, 'The [frontend-framework] panel needs the [inertia] front-end driver, which is not installed. Run `composer require filament/inertia`.');

it('does not support Svelte yet', function (): void {
    Panel::make()->svelte();
})->throws(LogicException::class, 'front end is not supported yet');

it('can be served with Livewire explicitly', function (): void {
    $panel = Panel::make()->id('frontend-framework')->livewire();

    expect($panel->getFrontendFramework())->toBe(FrontendFramework::Livewire)
        ->and($panel->getFrontendDriver())->toBeInstanceOf(LivewirePanelDriver::class);
});
