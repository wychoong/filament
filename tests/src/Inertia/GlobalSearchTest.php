<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Notifications\Notification;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

it('sends the global search field and the database notifications trigger in the layout', function (): void {
    $user = User::factory()->create();
    Notification::make()->title('Unread one')->sendToDatabase($user);

    $this->actingAs($user)
        ->get('/react/posts')
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.layout.globalSearch.position', 'topbar')
            ->where('filament.layout.globalSearch.keyBindings', ['mod+k'])
            ->where('filament.layout.globalSearch.debounce', 500)
            ->where('filament.layout.databaseNotifications.position', 'topbar')
            ->where('filament.layout.databaseNotifications.pollingInterval', 30000)
            ->where('filament.layout.databaseNotifications.unreadCount', 1)
            ->etc());
});

it('answers a global search with the results as data', function (): void {
    $this->actingAs(User::factory()->create());

    Post::factory()->create(['title' => 'Searchable needle']);
    Post::factory()->create(['title' => 'Something else']);

    $this->getJson('/react/posts?_globalSearch=needle', [PageController::ENDPOINT_HEADER => 'global-search'])
        ->assertSuccessful()
        ->assertJsonPath('query', 'needle')
        ->assertJsonPath('message', '1 result shown.')
        ->assertJsonPath('categories.0.label', 'posts')
        ->assertJsonCount(1, 'categories.0.results')
        ->assertJsonPath('categories.0.results.0.title', 'Searchable needle');

    $this->getJson('/react/posts?_globalSearch=missing', [PageController::ENDPOINT_HEADER => 'global-search'])
        ->assertSuccessful()
        ->assertJsonPath('categories', [])
        ->assertJsonPath('message', 'No search results found.');
});

it('lists, marks and removes only the user\'s own database notifications', function (): void {
    $user = User::factory()->create();
    $otherUser = User::factory()->create();

    Notification::make()->title('First')->sendToDatabase($user);
    Notification::make()->title('Second')->sendToDatabase($user);
    Notification::make()->title('Not yours')->sendToDatabase($otherUser);

    $this->actingAs($user);
    $headers = [PageController::ENDPOINT_HEADER => 'database-notifications'];

    $this->getJson('/react/posts?_summary=1', $headers)
        ->assertSuccessful()
        ->assertExactJson(['unreadCount' => 2, 'triggerLabel' => 'Notifications, 2 unread notifications']);

    $this->getJson('/react/posts', $headers)
        ->assertSuccessful()
        ->assertJsonCount(2, 'notifications')
        ->assertJsonPath('notifications.0.isUnread', true);

    $otherNotificationId = $otherUser->notifications()->first()->getKey();

    $this->postJson('/react/posts', ['operation' => 'remove', 'id' => $otherNotificationId], $headers)
        ->assertSuccessful()
        ->assertJsonCount(2, 'notifications');

    expect($otherUser->notifications()->count())->toBe(1);

    $firstId = $user->notifications()->where('data->title', 'First')->first()->getKey();

    $this->postJson('/react/posts', ['operation' => 'markAsRead', 'id' => $firstId], $headers)
        ->assertSuccessful()
        ->assertJsonPath('unreadCount', 1);

    $this->postJson('/react/posts', ['operation' => 'markAllAsRead'], $headers)
        ->assertSuccessful()
        ->assertJsonPath('unreadCount', 0);

    $this->postJson('/react/posts', ['operation' => 'remove', 'id' => $firstId], $headers)
        ->assertSuccessful()
        ->assertJsonCount(1, 'notifications');

    $this->postJson('/react/posts', ['operation' => 'clear'], $headers)
        ->assertSuccessful()
        ->assertJsonCount(0, 'notifications');

    $this->postJson('/react/posts', ['operation' => 'drop'], $headers)->assertStatus(400);
    $this->postJson('/react/posts', ['operation' => 'remove'], $headers)->assertStatus(400);

    expect($otherUser->notifications()->count())->toBe(1);
});

it('requires a signed-in user for the data endpoints', function (): void {
    $this->getJson('/react/posts?_globalSearch=needle', [PageController::ENDPOINT_HEADER => 'global-search'])
        ->assertUnauthorized();
});

it('searches with the keyboard and reads database notifications in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $user = User::factory()->create();
    $this->actingAs($user);

    $post = Post::factory()->create(['title' => 'Browser needle']);
    Notification::make()->title('Browser notification')->sendToDatabase($user);

    $page = visit("/{$panel}/posts");

    $page
        ->assertSee('Browser needle')
        ->assertSeeIn('.fi-topbar-database-notifications-btn .fi-badge', '1');

    // The panel's key binding (`mod+k`) focuses the field. Playwright's own key press does not return here, so the
    // key event is dispatched from the page.
    $page->script('document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, metaKey: navigator.platform.includes("Mac"), bubbles: true }))');

    $page
        ->assertScript('document.activeElement?.type', 'search')
        ->type('.fi-global-search-field input', 'needle')
        ->assertVisible('.fi-global-search-results-ctn')
        ->assertSeeIn('.fi-global-search-result-heading', 'Browser needle')
        ->screenshot(filename: "inertia-global-search-{$panel}")
        ->keys('.fi-global-search-field input', 'ArrowDown')
        ->assertScript('document.activeElement?.classList.contains("fi-global-search-result-link")', true)
        ->click('.fi-global-search-result-link')
        ->assertPathIs("/{$panel}/posts/{$post->getKey()}")
        ->click('.fi-topbar-database-notifications-btn')
        ->assertSee('Browser notification')
        ->click('Mark all as read')
        ->assertMissing('.fi-topbar-database-notifications-btn .fi-badge')
        ->screenshot(filename: "inertia-database-notifications-{$panel}")
        ->assertNoJavaScriptErrors();
})->with(['react', 'vue']);
