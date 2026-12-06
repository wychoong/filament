<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Inertia\Pages\ActionsPage;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\ActionRequests;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\Fluent\AssertableJson;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    ActionsPage::$isSecretVisible = false;
    ActionsPage::$isLockedDisabled = true;

    $this->actingAs(User::factory()->create());
});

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
            ->where('page.headerActions', fn ($actions): bool => collect($actions)->pluck('name')->all() === ['greet', 'publish', 'rename', 'leave', 'locked', 'compose', null])
            ->where('page.headerActions.4.isDisabled', true)
            ->where('page.headerActions.4.mount', null)
            ->where('actions.modals', [])
            ->etc());
});

it('runs a closure action without a modal and sends its notification, injecting the page as `$inertia`', function (): void {
    ActionRequests::run('/react/actions', ['name' => 'greet'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Hello from ActionsPage')
            ->where('actions.mountedActions', [])
            ->where('actions.modals', [])
            ->etc());
});

it('opens a confirmation modal with a partial reload, then runs the action when it is confirmed', function (): void {
    ActionRequests::open('/react/actions', ['name' => 'publish'])
        ->assertOk()
        ->assertJsonMissingPath('props.page')
        ->assertJsonMissingPath('props.table')
        ->assertJson(fn (AssertableJson $page) => $page
            ->where('props.actions.mountedActions.0.name', 'publish')
            ->where('props.actions.shouldRun', false)
            ->where('props.actions.modals.0.name', 'publish')
            ->where('props.actions.modals.0.isAlert', true)
            ->where('props.actions.modals.0.description', 'The post will be visible to everyone.')
            ->where('props.actions.modals.0.hasFormWrapper', true)
            ->where('props.actions.modals.0.footerActions.0.name', 'cancel')
            ->where('props.actions.modals.0.footerActions.0.closesModal', true)
            ->where('props.actions.modals.0.footerActions.1.name', 'submit')
            ->where('props.actions.modals.0.footerActions.1.submit', 'callMountedAction')
            ->where('props.filament.notifications', [])
            ->etc());

    ActionRequests::run('/react/actions', ['name' => 'publish'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.heading', 'Actions')
            ->where('filament.notifications.0.title.html', 'Published')
            ->where('actions.mountedActions', [])
            ->where('actions.modals', [])
            ->etc());
});

it('never runs an action while opening it, and asks the browser to run an action without a modal', function (): void {
    ActionRequests::open('/react/actions', ['name' => 'greet'])
        ->assertOk()
        ->assertJson(fn (AssertableJson $page) => $page
            ->where('props.actions.shouldRun', true)
            ->where('props.actions.mountedActions', [])
            ->where('props.filament.notifications', [])
            ->etc());

    ActionRequests::open('/react/actions', ['name' => 'leave'])
        ->assertOk()
        ->assertJson(fn (AssertableJson $page) => $page
            ->where('props.actions.shouldRun', true)
            ->etc());
});

it('opens a modal with a filled form, validates it keeping the modal open, and runs the action with its data', function (): void {
    ActionRequests::open('/react/actions', ['name' => 'rename'])
        ->assertOk()
        ->assertJson(fn (AssertableJson $page) => $page
            ->where('props.actions.mountedActions.0.data.name', 'Draft')
            ->where('props.actions.modals.0.hasFormWrapper', true)
            ->where('props.actions.modals.0.schema.components.0.statePath', 'mountedActions.0.data.name')
            ->etc());

    ActionRequests::run('/react/actions', ['name' => 'rename', 'data' => ['name' => 'Far too long a name']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => collect($errors)->keys()->all() === ['mountedActions.0.data.name'])
            ->where('actions.mountedActions.0.data.name', 'Far too long a name')
            ->where('actions.modals.0.name', 'rename')
            ->where('filament.notifications', [])
            ->etc());

    ActionRequests::run('/react/actions', ['name' => 'rename', 'data' => ['name' => 'Final']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Renamed to Final')
            ->where('actions.modals', [])
            ->etc());
});

it('follows a redirect an action asks for', function (): void {
    ActionRequests::run('/react/actions', ['name' => 'leave'])
        ->assertRedirect('/react/spike');
});

it('can neither open nor run a hidden action', function (): void {
    ActionRequests::open('/react/actions', ['name' => 'secret'])
        ->assertOk()
        ->assertJson(fn (AssertableJson $page) => $page
            ->where('props.filament.notifications', [])
            ->where('props.actions.mountedActions', [])
            ->where('props.actions.shouldRun', false)
            ->etc());

    ActionRequests::run('/react/actions', ['name' => 'secret'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications', [])
            ->etc());

    ActionRequests::run('/react/actions', ['name' => 'publish', 'parents' => [['name' => 'secret']]])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications', [])
            ->where('actions.mountedActions', [])
            ->etc());

    ActionsPage::$isSecretVisible = true;

    ActionRequests::run('/react/actions', ['name' => 'secret'])
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Secret ran')
            ->etc());
});

it('can neither open nor run a disabled action', function (): void {
    ActionRequests::open('/react/actions', ['name' => 'locked'])
        ->assertOk()
        ->assertJson(fn (AssertableJson $page) => $page
            ->where('props.filament.notifications', [])
            ->where('props.actions.shouldRun', false)
            ->etc());

    ActionRequests::run('/react/actions', ['name' => 'locked'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications', [])
            ->etc());
});

it('refuses an unknown endpoint and malformed or tampered action identities', function (array $action): void {
    ActionRequests::run('/react/actions', $action)->assertStatus(400);
})->with([
    'no name' => [['arguments' => []]],
    'blank name' => [['name' => '']],
    'arguments that are not a map' => [['name' => 'greet', 'arguments' => 'yes']],
    'an unknown context key' => [['name' => 'greet', 'context' => ['mountedFromUrl' => true]]],
    'a record key that is not a string or an integer' => [['name' => 'greet', 'context' => ['table' => true, 'recordKey' => ['1']]]],
    'a table flag that is not a boolean' => [['name' => 'greet', 'context' => ['table' => 'maybe']]],
    'parents that are not a list' => [['name' => 'greet', 'parents' => ['first' => ['name' => 'publish']]]],
    'a parent without a name' => [['name' => 'greet', 'parents' => [[]]]],
    'too many parents' => [['name' => 'greet', 'parents' => array_fill(0, 20, ['name' => 'publish'])]],
]);

it('refuses a request without an action identity, and shows the page for a `GET` that names no action', function (): void {
    $this->post('/react/actions', ['_state' => []], [PageController::ENDPOINT_HEADER => 'action'])
        ->assertStatus(400);

    // A redirect followed by the browser keeps the endpoint header of the request it answered.
    $this->get('/react/actions', [PageController::ENDPOINT_HEADER => 'action'])
        ->assertOk();

    $this->get('/react/actions?_action=' . urlencode('{not json'), [PageController::ENDPOINT_HEADER => 'action'])
        ->assertStatus(400);
});

it('opens an action from Filament\'s default action query parameters, as a deep link', function (): void {
    $this->get('/react/actions?action=rename')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.mountedActions.0.name', 'rename')
            ->where('actions.mountedActions.0.data.name', 'Draft')
            ->where('actions.modals.0.name', 'rename')
            ->where('actions.defaultActionParameters', fn ($parameters): bool => in_array('action', collect($parameters)->all(), true) && in_array('tableActionRecord', collect($parameters)->all(), true))
            ->etc());

    // An action without a modal is never run from a URL.
    $this->get('/react/actions?action=greet')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.mountedActions', [])
            ->where('filament.notifications', [])
            ->etc());

    $this->get('/react/actions?action=secret')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.mountedActions', [])
            ->etc());
});

it('refreshes a live field inside a modal through the schema endpoint, with the open actions restored', function (): void {
    $compose = ['name' => 'compose', 'data' => ['kind' => 'other', 'title' => 'Hello World', 'slug' => null]];

    $this->post('/react/actions', [
        '_state' => [],
        '_updated' => 'mountedActions.0.data.title',
        '_old' => null,
        '_action' => $compose,
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('actions.mountedActions.0.data.slug', 'hello-world')
            ->where('actions.modals.0.schema.components', fn ($components): bool => collect($components)->pluck('statePath')->all() === [
                'mountedActions.0.data.kind',
                'mountedActions.0.data.other',
                'mountedActions.0.data.title',
                'mountedActions.0.data.slug',
            ])
            ->etc());

    // A modal state path is refused without the open actions, or for an action that is not open.
    $this->post('/react/actions', [
        '_state' => [],
        '_updated' => 'mountedActions.0.data.title',
        '_old' => null,
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertForbidden();

    $this->post('/react/actions', [
        '_state' => [],
        '_updated' => 'mountedActions.1.data.title',
        '_old' => null,
        '_action' => $compose,
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertForbidden();

    $this->post('/react/actions', [
        '_state' => [],
        '_updated' => 'mountedActions.0.data.title',
        '_old' => null,
        '_action' => ['name' => 'secret', 'data' => ['title' => 'x']],
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertForbidden();
});

it('validates a field that a live field showed in a modal', function (): void {
    ActionRequests::run('/react/actions', ['name' => 'compose', 'data' => ['kind' => 'other', 'title' => 'Hello']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => collect($errors)->keys()->all() === ['mountedActions.0.data.other'])
            ->where('actions.modals.0.name', 'compose')
            ->etc());

    ActionRequests::run('/react/actions', ['name' => 'compose', 'data' => ['kind' => 'note', 'title' => 'Hello', 'slug' => 'hello']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Composed Hello (hello)')
            ->where('actions.mountedActions', [])
            ->etc());
});

it('keeps the modal open when the action halts, and closes it when the action cancels', function (): void {
    ActionRequests::run('/react/actions', ['name' => 'compose', 'data' => ['kind' => 'note', 'title' => 'halt']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Halted')
            ->where('actions.mountedActions.0.name', 'compose')
            ->where('actions.mountedActions.0.data.title', 'halt')
            ->where('actions.modals.0.name', 'compose')
            ->etc());

    ActionRequests::run('/react/actions', ['name' => 'compose', 'data' => ['kind' => 'note', 'title' => 'cancel']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications', [])
            ->where('actions.mountedActions', [])
            ->where('actions.modals', [])
            ->etc());
});

it('opens and runs a nested action with the parent\'s form data, and goes back to the parent modal', function (): void {
    $compose = ['name' => 'compose', 'data' => ['kind' => 'note', 'title' => 'Typed title', 'slug' => 'typed-title']];

    ActionRequests::open('/react/actions', ['name' => 'suggest', 'parents' => [$compose]])
        ->assertOk()
        ->assertJsonPath('props.actions.mountedActions.0.name', 'compose')
        ->assertJsonPath('props.actions.mountedActions.0.data.title', 'Typed title')
        ->assertJsonPath('props.actions.mountedActions.1.name', 'suggest')
        ->assertJsonPath('props.actions.mountedActions.1.data.suggestion', 'Re: Typed title')
        ->assertJsonPath('props.actions.modals.1.name', 'suggest')
        ->assertJsonPath('props.actions.modals.1.nestingIndex', 1)
        ->assertJsonPath('props.actions.modals.1.schema.components.0.statePath', 'mountedActions.1.data.suggestion');

    ActionRequests::run('/react/actions', ['name' => 'suggest', 'data' => ['suggestion' => 'Better title'], 'parents' => [$compose]])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Suggested Better title')
            ->where('actions.mountedActions', fn ($mountedActions): bool => collect($mountedActions)->pluck('name')->all() === ['compose'])
            ->where('actions.mountedActions.0.data.title', 'Typed title')
            ->where('actions.modals.0.name', 'compose')
            ->etc());

    // A nested action is refused under a parent that is not available, or that it does not belong to.
    ActionRequests::open('/react/actions', ['name' => 'suggest', 'parents' => [['name' => 'secret']]])
        ->assertOk()
        ->assertJsonPath('props.actions.mountedActions', []);

    ActionRequests::run('/react/actions', ['name' => 'suggest', 'data' => ['suggestion' => 'x'], 'parents' => [['name' => 'rename', 'data' => ['name' => 'a']]]])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications', [])
            ->etc());
});

it('renders an action group as a dropdown, and opens and runs the actions in it by name', function (): void {
    $this->get('/react/actions')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.headerActions.6.kind', 'group')
            ->where('page.headerActions.6.type', 'filament::components.icon-button')
            ->where('page.headerActions.6.layout', 'dropdown')
            ->where('page.headerActions.6.trigger.label', 'More actions')
            ->where('page.headerActions.6.trigger.view', 'icon-button')
            ->where('page.headerActions.6.dropdown.placement', 'bottom-end')
            ->where('page.headerActions.6.lists.0', fn ($actions): bool => collect($actions)->pluck('name')->all() === ['archive', 'tag'])
            ->where('page.headerActions.6.lists.0.0.view', 'grouped')
            ->where('page.headerActions.6.lists.0.0.type', 'filament::components.dropdown.list.item')
            ->where('page.headerActions.6.lists.0.0.attributes.class', fn (string $class): bool => str_contains($class, 'fi-dropdown-list-item'))
            ->where('page.headerActions.6.lists.0.1.opensModal', true)
            ->etc());

    ActionRequests::run('/react/actions', ['name' => 'archive'])
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Archived')
            ->etc());

    ActionRequests::open('/react/actions', ['name' => 'tag'])
        ->assertJsonPath('props.actions.modals.0.name', 'tag');

    ActionRequests::run('/react/actions', ['name' => 'tag', 'data' => ['tag' => 'urgent']])
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Tagged urgent')
            ->etc());

    ActionRequests::run('/react/actions', ['name' => 'hiddenInGroup'])
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications', [])
            ->etc());
});

it('opens and runs a user menu item that is an action, resolved from the panel', function (): void {
    $this->get('/react/actions')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.layout.userMenu.itemsAfterThemeSwitcher', fn ($items): bool => collect($items)->contains(
                fn (array $item): bool => ($item['name'] === 'leaveNote') && ($item['view'] === 'grouped') && ($item['mount']['context'] === ['userMenu' => true]) && $item['opensModal'],
            ))
            ->where('filament.layout.userMenu.itemsAfterThemeSwitcher', fn ($items): bool => collect($items)->contains(
                fn (array $item): bool => ($item['name'] === 'logout') && $item['shouldPostToUrl'] && filled($item['url']),
            ))
            ->etc());

    ActionRequests::open('/react/actions', ['name' => 'leaveNote', 'context' => ['userMenu' => true]])
        ->assertOk()
        ->assertJsonPath('props.actions.modals.0.name', 'leaveNote')
        ->assertJsonPath('props.actions.mountedActions.0.context.userMenu', true);

    ActionRequests::run('/react/actions', ['name' => 'leaveNote', 'context' => ['userMenu' => true], 'data' => ['note' => 'Hi']])
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Noted Hi')
            ->etc());

    // A page action is not a user menu item, and a user menu item is not a page action.
    ActionRequests::run('/react/actions', ['name' => 'greet', 'context' => ['userMenu' => true]])
        ->assertNotFound();

    ActionRequests::run('/react/actions', ['name' => 'leaveNote', 'data' => ['note' => 'Hi']])
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications', [])
            ->etc());
});

it('runs an action of a schema component with the form\'s state, and refuses a component key that does not exist', function (): void {
    $this->get('/react/reactivity')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.content.components.0.schemas.default.components.0.schemas.default.components', fn ($components): bool => collect($components)->contains(
                fn (array $component): bool => ($component['schemas']['default']['components'][0]['mount']['context']['schemaComponent'] ?? null) === 'form.slugActions',
            ))
            ->etc());

    ActionRequests::run('/react/reactivity', ['name' => 'fillSlug', 'context' => ['schemaComponent' => 'form.slugActions']], [
        '_state' => ['data' => ['type' => 'person', 'country' => 'fr', 'title' => 'My Title']],
    ])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.state.data.slug', 'my-title-filled')
            ->where('page.state.data.title', 'My Title')
            ->etc());

    ActionRequests::run('/react/reactivity', ['name' => 'fillSlug', 'context' => ['schemaComponent' => 'form.missing']], [
        '_state' => ['data' => ['type' => 'person', 'country' => 'fr', 'title' => 'My Title']],
    ])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->missing('page.state.data.slug')
            ->etc());
});

it('opens modals, validates their forms and runs actions in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    // A notification covers the header actions until it is closed.
    $closeNotification = '.fi-no-notification-close-btn';

    $page = visit("/{$panel}/actions");

    $page
        ->assertSee('Actions')
        ->click('Greet')
        ->assertSee('Hello from ActionsPage')
        ->click($closeNotification)
        ->assertDontSee('Hello from ActionsPage')
        ->click('Rename')
        ->assertVisible('.fi-modal-window')
        ->assertValue('[id="mountedActionSchema0.name"]', 'Draft')
        ->screenshot(filename: "inertia-{$panel}-actions-modal")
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
})->with(['react', 'vue']);
it('opens action groups, nested modals, live modal fields and user menu actions in the browser, keeping the URL', function (string $panel): void {
    Artisan::call('filament:assets');

    $closeNotification = '.fi-no-notification-close-btn';

    $page = visit("/{$panel}/actions?greeting=1");

    $page
        ->assertSee('Actions')
        ->click('[aria-label="More actions"]')
        ->assertVisible('[role="menu"]')
        ->screenshot(filename: "inertia-{$panel}-action-group-open")
        ->click('[role="menuitem"]:has-text("Archive")')
        ->assertSee('Archived')
        ->click($closeNotification)
        ->click('Compose')
        ->assertVisible('.fi-modal-window')
        ->select('[id="mountedActionSchema0.kind"]', 'other')
        ->assertVisible('[id="mountedActionSchema0.other"]')
        ->type('[id="mountedActionSchema0.title"]', 'Hello World')
        ->click('[id="mountedActionSchema0.slug"]')
        ->assertValue('[id="mountedActionSchema0.slug"]', 'hello-world')
        ->click('.fi-modal-footer-actions button:has-text("Suggest")')
        ->assertValue('[id="mountedActionSchema1.suggestion"]', 'Re: Hello World')
        ->screenshot(filename: "inertia-{$panel}-nested-action-open")
        ->assertScript('window.location.search', '?greeting=1')
        ->clear('[id="mountedActionSchema1.suggestion"]')
        ->type('[id="mountedActionSchema1.suggestion"]', 'Better')
        ->click('[data-fi-modal-id="suggest"] .fi-modal-footer-actions button[type="submit"]')
        ->assertSee('Suggested Better')
        ->assertValue('[id="mountedActionSchema0.title"]', 'Hello World')
        ->type('[id="mountedActionSchema0.other"]', 'Something')
        ->click('[data-fi-modal-id="compose"] .fi-modal-footer-actions button[type="submit"]')
        ->assertSee('Composed Hello World (hello-world)')
        ->assertMissing('.fi-modal-window')
        // Notifications cover the user menu until they are closed.
        ->click('.fi-no-notification:has-text("Suggested Better") .fi-no-notification-close-btn')
        ->click('.fi-no-notification:has-text("Composed") .fi-no-notification-close-btn')
        ->assertDontSee('Composed Hello World')
        ->click('.fi-user-menu-trigger')
        ->click('[role="menuitem"]:has-text("Leave a note")')
        ->type('[id="mountedActionSchema0.note"]', 'Hi')
        ->click('.fi-modal-footer-actions button[type="submit"]')
        ->assertSee('Noted Hi')
        ->assertNoJavaScriptErrors();

    $page = visit("/{$panel}/actions?action=rename");

    $page
        ->assertVisible('.fi-modal-window')
        ->assertValue('[id="mountedActionSchema0.name"]', 'Draft')
        ->click('Cancel')
        ->assertMissing('.fi-modal-window')
        ->assertScript('window.location.search', '')
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);

it('deletes a record through the confirmation modal of the delete action and redirects to the list', function (): void {
    $post = Post::factory()->create();

    ActionRequests::open("/react/posts/{$post->getKey()}/edit", ['name' => 'delete'])
        ->assertOk()
        ->assertJson(fn (AssertableJson $page) => $page
            ->where('props.actions.modals.0.name', 'delete')
            ->where('props.actions.modals.0.isAlert', true)
            ->etc());

    $this->assertNotSoftDeleted($post);

    ActionRequests::run("/react/posts/{$post->getKey()}/edit", ['name' => 'delete'])
        ->assertRedirect('/react/posts');

    $this->assertSoftDeleted($post);
});
