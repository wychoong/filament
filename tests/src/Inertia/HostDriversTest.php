<?php

use Filament\Inertia\Hosts\InertiaHostDriver;
use Filament\Livewire\Hosts\LivewireHostDriver;
use Filament\Notifications\Http\Middleware\PublishNotifications;
use Filament\Notifications\NotificationMailbox;
use Filament\Support\Hosts\HostContext;
use Filament\Support\Hosts\Hosts;
use Filament\Support\Hosts\PlainHostDriver;
use Filament\Tests\Fixtures\Inertia\Pages\SpikePage;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Http\Request;
use Livewire\Component;
use Symfony\Component\HttpFoundation\Response;

uses(InertiaTestCase::class);

it('gives each host the driver that drives it', function (): void {
    $livewireComponent = new class extends Component
    {
        public function render(): string
        {
            return '<div></div>';
        }
    };

    expect(Hosts::for($livewireComponent))->toBeInstanceOf(LivewireHostDriver::class)
        ->and(Hosts::for(new SpikePage))->toBeInstanceOf(InertiaHostDriver::class)
        ->and(Hosts::for(SpikePage::class))->toBeInstanceOf(InertiaHostDriver::class)
        ->and(Hosts::for(new stdClass))->toBeInstanceOf(PlainHostDriver::class);
});

it('keeps request state of an Inertia host in its host context, and in memory without one', function (): void {
    $page = new SpikePage;
    $owner = new stdClass;
    $driver = Hosts::for($page);

    $driver->pushToRequestStore($page, $owner, 'callbacks', 'one', 'one');

    expect($driver->hasInRequestStore($page, $owner, 'callbacks', 'one'))->toBeTrue()
        ->and($driver->isUpdateRequest($page))->toBeFalse()
        ->and($driver->hasRedirect($page))->toBeFalse();

    $page->setHostContext($context = new HostContext('page'));
    $context->markAsUpdateRequest();
    $page->redirect('/elsewhere');

    expect($driver->hasInRequestStore($page, $owner, 'callbacks', 'one'))->toBeFalse()
        ->and($driver->isUpdateRequest($page))->toBeTrue()
        ->and($driver->isUpdateRoute($page))->toBeFalse()
        ->and($driver->hasRedirect($page))->toBeTrue();

    $driver->pushToRequestStore($page, $owner, 'callbacks', 'two', 'two');

    expect($context->hasInRequestStore('callbacks', 'two'))->toBeTrue();
});

it('lets a front-end driver publish notifications in its own response', function (): void {
    $published = [];

    PublishNotifications::publishUsing('test', function (Request $request, Response $response, NotificationMailbox $mailbox) use (&$published): bool {
        $published[] = $request->path();

        return true;
    });

    $this->actingAs(User::factory()->create());

    try {
        $this->get('/react/spike')->assertSuccessful();
    } finally {
        PublishNotifications::publishUsing('test', null);
    }

    expect($published)->toContain('react/spike');
});
