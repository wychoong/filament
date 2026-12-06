<?php

use Filament\Enums\FrontendFramework;
use Filament\Inertia\Component;
use Filament\Inertia\Forms\Components\FileUpload as InertiaFileUpload;
use Filament\Inertia\Http\Controllers\PageController;
use Filament\Panel;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tests\Fixtures\Inertia\Columns\HtmlRecordingIconColumn;
use Filament\Tests\Fixtures\Inertia\Columns\HtmlRecordingTextColumn;
use Filament\Tests\Fixtures\Inertia\Columns\HtmlRenderingRecorder;
use Filament\Tests\Fixtures\Inertia\Pages\SpikePage;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\ActionRequests;
use Filament\Tests\InertiaOnly\InertiaOnlyTestCase;
use Illuminate\Contracts\View\View as ViewContract;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\View;
use Inertia\Testing\AssertableInertia;

uses(InertiaOnlyTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

it('runs without Livewire', function (): void {
    expect(class_exists('Livewire\\Component'))->toBeFalse()
        ->and(get_parent_class(Component::class))->toBeFalse()
        ->and(is_subclass_of(SpikePage::class, Component::class))->toBeTrue();
});

it('names `filament/livewire` when a Livewire page is used by its older name without Livewire', function (): void {
    expect(fn () => class_exists('Filament\\Pages\\Dashboard'))
        ->toThrow(LogicException::class, '[Filament\\Pages\\Dashboard] is a Livewire component, provided by `filament/livewire`, which is not installed. Run `composer require filament/livewire`, or extend [Filament\\Inertia\\Pages\\Dashboard] to serve the page with the Inertia driver.');
});

it('serves a panel without a framework call with React, and names the package a Livewire panel needs', function (): void {
    expect(Panel::make()->id('default-framework')->getFrontendFramework())->toBe(FrontendFramework::React);

    expect(fn () => Panel::make()->id('classic')->livewire()->getFrontendDriver())
        ->toThrow(LogicException::class, 'The [classic] panel needs the [livewire] front-end driver, which is not installed. Run `composer require filament/livewire`.');
});

it('renders a page without loading a `Livewire\` class', function (): void {
    $this->get('/react/spike')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('filament-panels::pages.page')
            ->where('page.state.data.name', 'Dan')
            ->etc());

    expect($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});

it('submits a form without loading a `Livewire\` class', function (): void {
    $this->post('/react/spike', [
        '_method_name' => 'save',
        '_state' => ['data' => ['name' => 'Taylor']],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.state.data.name', 'Taylor')
            ->where('filament.notifications.0.title.html', 'Saved Taylor')
            ->etc());

    $this->post('/react/spike', [
        '_method_name' => 'save',
        '_state' => ['data' => ['name' => '']],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => collect($errors)->all() === ['data.name' => 'The name field is required.'])
            ->etc());

    expect($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});

it('refreshes a schema after a live field changes without loading a `Livewire\` class', function (): void {
    $this->post('/react/reactivity', [
        '_updated' => 'data.title',
        '_old' => 'Old title',
        '_state' => ['data' => ['type' => 'person', 'title' => 'New title']],
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.state.data.slug', 'new-title')
            ->where('page.state.data.previous_title', 'Old title')
            ->etc());

    expect($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});

it('creates and edits a record of a resource without loading a `Livewire\` class', function (): void {
    $this->get('/react/posts/create')->assertOk();

    $this->post('/react/posts/create', [
        '_method_name' => 'create',
        '_state' => ['data' => ['title' => 'Hello', 'rating' => 3]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertStatus(303);

    $post = Post::query()->sole();

    $this->get("/react/posts/{$post->getKey()}/edit")
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.state.data.title', 'Hello')
            ->where('filament.notifications.0.title.html', 'Created')
            ->etc());

    $this->post("/react/posts/{$post->getKey()}/edit", [
        '_method_name' => 'save',
        '_state' => ['data' => ['title' => 'Renamed', 'rating' => 3]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Saved')
            ->etc());

    expect($post->refresh()->title)->toBe('Renamed');

    ActionRequests::run("/react/posts/{$post->getKey()}/edit", ['name' => 'delete'])
        ->assertRedirect('/react/posts');

    $this->assertSoftDeleted($post);

    expect($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});

it('uploads and saves files in the shared and the Inertia upload fields without loading a `Livewire\` class', function (): void {
    Storage::fake('public');
    Storage::fake('local');

    $upload = fn (string $component, UploadedFile $file): ?string => $this->post('/react/uploads', [
        '_component' => $component,
        '_state' => json_encode(['data' => []]),
        'file' => $file,
    ], [PageController::ENDPOINT_HEADER => 'upload', 'Accept' => 'application/json'])
        ->assertOk()
        ->json('reference');

    // `avatar` is the shared `FileUpload`, whose upload methods keep Livewire's signatures; `documents` is the Inertia
    // driver's field, whose overrides widen them to `UploadedFile | Livewire's TemporaryUploadedFile`.
    $avatar = $upload('form.avatar', UploadedFile::fake()->image('me.png', 20, 20));
    $document = $upload('form.documents', UploadedFile::fake()->createWithContent('report.txt', 'Quarterly report'));

    $response = $this->post('/react/uploads', [
        '_method_name' => 'save',
        '_state' => ['data' => ['avatar' => ['a' => $avatar], 'documents' => ['b' => $document]]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', [])
            ->where('filament.notifications.0.title.html', 'Saved uploads')
            ->etc());

    $body = $response->viewData('page')['props']['filament']['notifications'][0]['body'];
    $saved = json_decode(html_entity_decode(is_array($body) ? $body['html'] : $body), associative: true);

    expect($saved['avatar'])->toStartWith('avatars/')
        ->and($saved['documents'][0])->toStartWith('docs/');

    Storage::disk('public')->assertExists([$saved['avatar'], $saved['documents'][0]]);

    expect((new ReflectionMethod(InertiaFileUpload::class, 'saveUploadedFile'))->getParameters()[0]->getType()->__toString())
        ->toBe('Illuminate\\Http\\UploadedFile|Livewire\\Features\\SupportFileUploads\\TemporaryUploadedFile')
        ->and($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});

it('opens a modal, validates its form and runs actions without loading a `Livewire\` class', function (): void {
    $this->get('/react/actions')->assertOk();

    ActionRequests::open('/react/actions', ['name' => 'rename'])
        ->assertOk()
        ->assertJsonPath('props.actions.modals.0.name', 'rename')
        ->assertJsonPath('props.actions.mountedActions.0.data.name', 'Draft');

    ActionRequests::run('/react/actions', ['name' => 'rename', 'data' => ['name' => '']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => collect($errors)->keys()->all() === ['mountedActions.0.data.name'])
            ->etc());

    ActionRequests::run('/react/actions', ['name' => 'rename', 'data' => ['name' => 'Final']])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Renamed to Final')
            ->where('actions.modals', [])
            ->etc());

    ActionRequests::run('/react/actions', ['name' => 'greet'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Hello from ActionsPage')
            ->etc());

    expect($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});

it('lists, searches, filters and deletes records in a table without loading a `Livewire\` class', function (): void {
    $kept = Post::factory()->create(['title' => 'Kept', 'string_backed_enum' => 'one']);
    $deleted = Post::factory()->create(['title' => 'Deleted', 'string_backed_enum' => 'one']);
    $selected = Post::factory()->create(['title' => 'Selected', 'string_backed_enum' => 'two']);

    $this->get('/react/posts?search=Kept&sort=title:asc')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('table.records', fn ($records): bool => collect($records)->pluck('key')->all() === [(string) $kept->getKey()])
            ->where('table.search.placeholder', 'Search')
            ->where('table.pagination.overview', 'Showing 1 result')
            ->etc());

    $this->get('/react/posts?filters[string_backed_enum][value]=two', [
        'X-Inertia' => 'true',
        'X-Inertia-Partial-Component' => 'filament-panels::pages.page',
        'X-Inertia-Partial-Data' => 'table',
    ])
        ->assertOk()
        ->assertJsonPath('props.table.records.0.key', (string) $selected->getKey())
        ->assertJsonMissingPath('props.page');

    ActionRequests::run('/react/posts', ['name' => 'delete', 'context' => ['recordKey' => (string) $deleted->getKey(), 'table' => true]])
        ->assertOk();

    ActionRequests::run('/react/posts?filters[string_backed_enum][value]=two', ['name' => 'delete', 'context' => ['table' => true, 'bulk' => true]], [
        '_selectedTableRecords' => [(string) $selected->getKey(), (string) $kept->getKey()],
    ])
        ->assertOk();

    $this->assertSoftDeleted($deleted);
    $this->assertSoftDeleted($selected);
    $this->assertNotSoftDeleted($kept);

    expect($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});

it('renders the table without a Blade view or column HTML and without loading a `Livewire\` class', function (): void {
    app()->bind(TextColumn::class, HtmlRecordingTextColumn::class);
    app()->bind(IconColumn::class, HtmlRecordingIconColumn::class);
    HtmlRenderingRecorder::flush();

    Post::factory()->count(3)->create(['published_at' => now()]);

    $views = [];
    View::creator('*', function (ViewContract $view) use (&$views): void {
        $views[] = $view->name();
    });

    $this->get('/react/posts?sort=title:asc', ['X-Inertia' => 'true'])
        ->assertOk()
        ->assertJsonCount(3, 'props.table.records')
        ->assertJsonPath('props.table.columns.0.type', TextColumn::class)
        ->assertJsonPath('props.table.records.0.cells.0.props.layout', 'single');

    expect($views)->toBe([])
        ->and(HtmlRenderingRecorder::$renderedColumns)->toBe([])
        ->and(TextColumn::make('title'))->toBeInstanceOf(HtmlRecordingTextColumn::class)
        ->and($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});

it('signs in and out and sends the layout without loading a `Livewire\` class', function (): void {
    auth()->logout();

    $user = User::factory()->create(['password' => bcrypt('secret')]);

    $this->get('/react/login')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('filament-panels::pages.simple')
            ->etc());

    $this->post('/react/login', [
        '_method_name' => 'authenticate',
        '_state' => ['data' => ['email' => $user->email, 'password' => 'secret', 'remember' => false]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertStatus(303);

    $this->assertAuthenticatedAs($user);

    $this->get('/react/posts')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.layout.user.name', $user->name)
            ->has('filament.layout.navigation.0.items')
            ->etc());

    $this->post('/react/logout')->assertRedirect('/react/login');

    $this->assertGuest();

    expect($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});

it('renders and refreshes JS fields and components and submits them without loading a `Livewire\` class', function (): void {
    $this->get('/react/js-renderer')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.content.components.0.schemas.default.components.0.schemas.default.components.1.props.rendererConfiguration', ['colour' => 'red'])
            ->etc());

    $this->post('/react/js-renderer', [
        '_updated' => 'data.colour',
        '_old' => 'red',
        '_state' => ['data' => ['colour' => 'blue']],
    ], [PageController::ENDPOINT_HEADER => 'schema'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.content.components.0.schemas.default.components.0.schemas.default.components.1.props.rendererConfiguration', ['colour' => 'blue'])
            ->etc());

    $this->post('/react/js-renderer', [
        '_method_name' => 'save',
        '_state' => ['data' => ['colour' => 'blue']],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.notifications.0.title.html', 'Saved blue')
            ->etc());

    expect($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});

it('renders dashboard widgets and a relation manager without loading a `Livewire\` class', function (): void {
    $user = User::factory()->create();
    Post::factory()->create(['author_id' => $user->getKey(), 'title' => 'Related post']);

    $dashboard = json_encode($this->get('/react')->assertOk()->inertiaProps('page.content'));
    $editUser = json_encode($this->get("/react/users/{$user->getKey()}/edit")->assertOk()->inertiaProps('page.content'));

    expect($dashboard)->toContain('"widget":"posts-stats"')->toContain('"widget":"latest-posts"')
        ->and($editUser)->toContain('"relationManager":"posts"')->toContain('Related post')
        ->and($this->getLoadedLivewireClasses())->toBe([])
        ->and($this->getBlockedLivewireClasses())->toBe([]);
});
