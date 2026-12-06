<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Resources\Pages\Page;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\Pages\EditPost;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\PostResource;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

it('renders the create page with the form and its actions', function (): void {
    $this->get('/react/posts/create')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('filament-panels::pages.page')
            ->where('page.heading', 'Create Post')
            ->where('page.content.components.0.props.submitHandler', 'create')
            ->where('page.content.components.0.schemas.footer.components.0.type', 'filament-schemas::components.actions')
            ->where('page.content.components.0.schemas.footer.components.0.schemas.default.components.0.name', 'create')
            ->where('page.content.components.0.schemas.footer.components.0.schemas.default.components.0.submit', 'create')
            ->where('page.content.components.0.schemas.footer.components.0.schemas.default.components.1.method', 'createAnother')
            ->where('page.content.components.0.schemas.footer.components.0.schemas.default.components.2.name', 'cancel')
            ->etc());
});

it('creates a record and redirects to its edit page', function (): void {
    $this->post('/react/posts/create', [
        '_method_name' => 'create',
        '_state' => ['data' => ['title' => 'Hello', 'rating' => 7, 'content' => 'World', 'is_published' => false]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertStatus(303)
        ->assertRedirect('/react/posts/' . Post::query()->first()->getKey() . '/edit');

    expect(Post::query()->sole())
        ->title->toBe('Hello')
        ->rating->toBe(7)
        ->content->toBe('World')
        ->is_published->toBeFalse();
});

it('renders the create page with validation errors and creates nothing', function (): void {
    $this->post('/react/posts/create', [
        '_method_name' => 'create',
        '_state' => ['data' => ['title' => '', 'rating' => 11]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => collect($errors)->keys()->sort()->values()->all() === ['data.rating', 'data.title'])
            ->where('page.state.data.rating', 11)
            ->etc());

    expect(Post::query()->count())->toBe(0);
});

it('calls the method of a form action and renders the page it leaves', function (): void {
    $this->post('/react/posts/create', [
        '_method_name' => 'createAnother',
        '_state' => ['data' => ['title' => 'First', 'rating' => 1]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.state.data.title', null)
            ->where('filament.notifications.0.title.html', 'Created')
            ->etc());

    expect(Post::query()->sole()->title)->toBe('First');
});

it('refuses to call a page method that no visible action or form calls', function (): void {
    $this->post('/react/posts/create', [
        '_method_name' => 'save',
        '_state' => ['data' => ['title' => 'Hello']],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertForbidden();

    expect(Post::query()->count())->toBe(0);
});

it('renders the edit page with the record\'s state', function (): void {
    $post = Post::factory()->create(['title' => 'Existing', 'rating' => 3]);

    $this->get("/react/posts/{$post->getKey()}/edit")
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.state.data.title', 'Existing')
            ->where('page.state.data.rating', 3)
            ->where('page.content.components.0.props.submitHandler', 'save')
            ->etc());
});

it('saves the record from the edit page', function (): void {
    $post = Post::factory()->create(['title' => 'Existing']);

    $this->post("/react/posts/{$post->getKey()}/edit", [
        '_method_name' => 'save',
        '_state' => ['data' => ['title' => 'Renamed', 'rating' => 5, 'is_published' => true]],
    ], [PageController::ENDPOINT_HEADER => 'submit'])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('page.state.data.title', 'Renamed')
            ->where('filament.notifications.0.title.html', 'Saved')
            ->etc());

    expect($post->refresh())
        ->title->toBe('Renamed')
        ->rating->toBe(5);
});

it('responds with not found for a record that does not exist', function (): void {
    $this->get('/react/posts/999/edit')->assertNotFound();
});

it('creates and edits a record in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $page = visit("/{$panel}/posts/create")
        ->assertSee('Create Post')
        ->assertMissing('[id="form.published_at"]')
        ->click('[id="form.is_published"]')
        ->assertVisible('[id="form.published_at"]')
        ->type('[id="form.rating"]', '4')
        ->click('.fi-sc-form button[type="submit"]')
        ->assertSee('The title field is required.')
        ->type('[id="form.title"]', 'From the browser')
        ->click('.fi-sc-form button[type="submit"]')
        ->assertSee('Edit Post')
        ->assertSee('Created')
        ->assertValue('[id="form.title"]', 'From the browser')
        ->clear('[id="form.title"]')
        ->type('[id="form.title"]', 'Renamed in the browser')
        ->click('Save changes')
        ->assertSee('Saved')
        ->assertNoJavaScriptErrors()
        ->screenshot(filename: "inertia-{$panel}-edit-record");

    expect(Post::query()->sole())
        ->title->toBe('Renamed in the browser')
        ->rating->toBe(4)
        ->is_published->toBeTrue();
})->with(['react', 'vue']);

it('passes an Inertia resource page to `getRecordSubNavigation()` only when the override accepts it', function (): void {
    $accepts = new ReflectionMethod(EditPost::class, 'acceptsRecordSubNavigationPage');
    $page = new EditPost;

    $typedWithOlderName = new class extends PostResource
    {
        public static function getRecordSubNavigation(Page $page): array
        {
            return [];
        }
    };

    $typedWithUnion = new class extends PostResource
    {
        public static function getRecordSubNavigation(Page | Filament\Inertia\Resources\Pages\Page $page): array
        {
            return [];
        }
    };

    $untyped = new class extends PostResource
    {
        public static function getRecordSubNavigation($page): array
        {
            return [];
        }
    };

    expect($accepts->invoke(null, $typedWithOlderName::class, $page))->toBeFalse()
        ->and($accepts->invoke(null, $typedWithUnion::class, $page))->toBeTrue()
        ->and($accepts->invoke(null, $untyped::class, $page))->toBeTrue();
});
