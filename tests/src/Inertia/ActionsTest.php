<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Inertia\Pages\ActionsPage;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    ActionsPage::$isSecretVisible = false;
    ActionsPage::$isLockedDisabled = true;

    $this->actingAs(User::factory()->create());
});

function postAction(string $url, array $data, array $headers = []): TestResponse
{
    return test()->post($url, [
        '_state' => [],
        ...$data,
    ], [PageController::ENDPOINT_HEADER => 'action', ...$headers]);
}

it('renders the header actions with what a click mounts', function (): void {
    $this->get('/react/actions')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.headerActions.0.name', 'greet')
            ->where('page.headerActions.0.mount.name', 'greet')
            ->where('page.headerActions.0.opensModal', false)
            ->where('page.headerActions.1.name', 'publish')
            ->where('page.headerActions.1.opensModal', true)
            ->where('page.headerActions.2.name', 'rename')
            ->where('page.headerActions.2.opensModal', true)
            ->where('page.headerActions', fn ($actions): bool => collect($actions)->pluck('name')->all() === ['greet', 'publish', 'rename', 'leave', 'locked'])
            ->where('page.headerActions.4.isDisabled', true)
            ->where('page.headerActions.4.mount', null)
            ->where('actions.modals', [])
            ->etc());
});

it('runs a closure action without a modal and sends its notification, injecting the page as `$inertia`', function (): void {
    postAction('/react/actions', ['_operation' => 'mount', '_action' => ['name' => 'greet']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Hello from ActionsPage')
            ->where('actions.mountedActions', [])
            ->where('actions.modals', [])
            ->etc());
});

it('opens a confirmation modal, then runs the action when it is confirmed', function (): void {
    postAction('/react/actions', ['_operation' => 'mount', '_action' => ['name' => 'publish']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.mountedActions.0.name', 'publish')
            ->where('actions.modals.0.name', 'publish')
            ->where('actions.modals.0.isAlert', true)
            ->where('actions.modals.0.description', 'The post will be visible to everyone.')
            ->where('actions.modals.0.hasFormWrapper', true)
            ->where('actions.modals.0.footerActions.0.name', 'cancel')
            ->where('actions.modals.0.footerActions.0.closesModal', true)
            ->where('actions.modals.0.footerActions.1.name', 'submit')
            ->where('actions.modals.0.footerActions.1.submit', 'callMountedAction')
            ->where('filament.notifications', [])
            ->etc());

    postAction('/react/actions', [
        '_operation' => 'call',
        '_mountedActions' => [['name' => 'publish']],
    ])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Published')
            ->where('actions.modals', [])
            ->etc());
});

it('sends only the modal when the browser asks for a partial reload and a modal opens', function (): void {
    $this->post('/react/actions', [
        '_state' => [],
        '_operation' => 'mount',
        '_action' => ['name' => 'publish'],
    ], [
        PageController::ENDPOINT_HEADER => 'action',
        'X-Inertia' => 'true',
        'X-Inertia-Partial-Component' => 'filament-panels::pages.page',
        'X-Inertia-Partial-Data' => 'actions,filament,errors',
    ])
        ->assertOk()
        ->assertJsonPath('props.actions.modals.0.name', 'publish')
        ->assertJsonMissingPath('props.page');
});

it('sends the whole page when the browser asked for a partial reload but the action ran', function (): void {
    $this->post('/react/actions', [
        '_state' => [],
        '_operation' => 'mount',
        '_action' => ['name' => 'greet'],
    ], [
        PageController::ENDPOINT_HEADER => 'action',
        'X-Inertia' => 'true',
        'X-Inertia-Partial-Component' => 'filament-panels::pages.page',
        'X-Inertia-Partial-Data' => 'actions,filament,errors',
    ])
        ->assertOk()
        ->assertJsonPath('props.page.heading', 'Actions')
        ->assertJsonPath('props.filament.notifications.0.title.html', 'Hello from ActionsPage');
});

it('opens a modal with a filled form, validates it, and runs the action with its data', function (): void {
    postAction('/react/actions', ['_operation' => 'mount', '_action' => ['name' => 'rename']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.mountedActions.0.data.name', 'Draft')
            ->where('actions.modals.0.hasFormWrapper', true)
            ->where('actions.modals.0.schema.components.0.statePath', 'mountedActions.0.data.name')
            ->etc());

    postAction('/react/actions', [
        '_operation' => 'call',
        '_mountedActions' => [['name' => 'rename', 'data' => ['name' => 'Far too long a name']]],
    ])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => collect($errors)->keys()->all() === ['mountedActions.0.data.name'])
            ->where('actions.mountedActions.0.data.name', 'Far too long a name')
            ->where('actions.modals.0.name', 'rename')
            ->where('filament.notifications', [])
            ->etc());

    postAction('/react/actions', [
        '_operation' => 'call',
        '_mountedActions' => [['name' => 'rename', 'data' => ['name' => 'Final']]],
    ])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Renamed to Final')
            ->where('actions.modals', [])
            ->etc());
});

it('follows a redirect an action asks for', function (): void {
    postAction('/react/actions', ['_operation' => 'mount', '_action' => ['name' => 'leave']])
        ->assertRedirect('/react/spike');
});

it('can neither open nor run a hidden action', function (): void {
    postAction('/react/actions', ['_operation' => 'mount', '_action' => ['name' => 'secret']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications', [])
            ->where('actions.mountedActions', [])
            ->etc());

    postAction('/react/actions', [
        '_operation' => 'call',
        '_mountedActions' => [['name' => 'secret']],
    ])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications', [])
            ->etc());

    ActionsPage::$isSecretVisible = true;

    postAction('/react/actions', ['_operation' => 'mount', '_action' => ['name' => 'secret']])
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Secret ran')
            ->etc());
});

it('can neither open nor run a disabled action', function (): void {
    postAction('/react/actions', ['_operation' => 'mount', '_action' => ['name' => 'locked']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications', [])
            ->etc());

    postAction('/react/actions', [
        '_operation' => 'call',
        '_mountedActions' => [['name' => 'locked']],
    ])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications', [])
            ->etc());
});

it('refuses an unknown operation and a malformed stack', function (): void {
    postAction('/react/actions', ['_operation' => 'unknown'])
        ->assertStatus(400);

    postAction('/react/actions', ['_operation' => 'call', '_mountedActions' => [['arguments' => []]]])
        ->assertStatus(400);
});

it('opens modals, validates their forms and runs actions in the browser', function (): void {
    Artisan::call('filament:assets');

    // A notification covers the header actions until it is closed.
    $closeNotification = '.fi-no-notification-close-btn';

    $page = visit('/react/actions');

    $page
        ->assertSee('Actions')
        ->click('Greet')
        ->assertSee('Hello from ActionsPage')
        ->click($closeNotification)
        ->assertDontSee('Hello from ActionsPage')
        ->click('Rename')
        ->assertVisible('.fi-modal-window')
        ->assertValue('[id="mountedActionSchema0.name"]', 'Draft')
        ->screenshot(filename: 'inertia-actions-modal')
        ->clear('[id="mountedActionSchema0.name"]')
        ->click('.fi-modal-footer-actions button[type="submit"]')
        ->assertSee('The name field is required.')
        ->clear('[id="mountedActionSchema0.name"]')
        ->type('[id="mountedActionSchema0.name"]', 'Final')
        ->keys('[id="mountedActionSchema0.name"]', 'Enter')
        ->assertSee('Renamed to Final')
        ->assertMissing('.fi-modal-window')
        ->click($closeNotification)
        ->assertDontSee('Renamed to Final')
        ->click('Publish')
        ->assertSee('The post will be visible to everyone.')
        ->click('Cancel')
        ->assertMissing('.fi-modal-window')
        ->click('Publish')
        ->assertSee('The post will be visible to everyone.')
        // Playwright's key press does not return once the key removes the focused element, so the
        // Escape key is dispatched to it from the page.
        ->script('document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))');

    $page
        ->assertMissing('.fi-modal-window')
        ->click('Publish')
        ->assertSee('The post will be visible to everyone.')
        ->click('Confirm')
        ->assertSee('Published')
        ->assertMissing('.fi-modal-window')
        ->assertNoJavaScriptErrors();
});
it('deletes a record through the confirmation modal of the delete action and redirects to the list', function (): void {
    $post = Post::factory()->create();

    postAction("/react/posts/{$post->getKey()}/edit", ['_operation' => 'mount', '_action' => ['name' => 'delete']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.modals.0.name', 'delete')
            ->where('actions.modals.0.isAlert', true)
            ->etc());

    $this->assertNotSoftDeleted($post);

    postAction("/react/posts/{$post->getKey()}/edit", [
        '_operation' => 'call',
        '_mountedActions' => [['name' => 'delete']],
    ])
        ->assertRedirect('/react/posts');

    $this->assertSoftDeleted($post);
});
