<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

function submitLogin(array $data): TestResponse
{
    return test()->post('/react/login', [
        '_method_name' => 'authenticate',
        '_state' => ['data' => $data],
    ], [PageController::ENDPOINT_HEADER => 'submit']);
}

it('sends a guest to the login page, a simple page', function (): void {
    $this->get('/react/posts')->assertRedirect('/react/login');

    $this->get('/react/login')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('filament-panels::pages.simple')
            ->where('page.heading', 'Sign in')
            ->where('page.hasLogo', true)
            ->where('page.maxWidthClass', 'fi-width-lg')
            ->where('page.content.components.1.props.submitHandler', 'authenticate')
            ->where('filament.layout', null)
            ->etc());
});

it('refuses wrong credentials, then signs in and follows the intended URL', function (): void {
    $user = User::factory()->create(['password' => bcrypt('secret')]);

    $this->get('/react/posts')->assertRedirect('/react/login');

    submitLogin(['email' => $user->email, 'password' => 'wrong', 'remember' => false])
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('errors', fn ($errors): bool => collect($errors)->keys()->all() === ['data.email'])
            ->etc());

    $this->assertGuest();

    submitLogin(['email' => $user->email, 'password' => 'secret', 'remember' => false])
        ->assertStatus(303)
        ->assertRedirect('/react/posts');

    $this->assertAuthenticatedAs($user);
});

it('sends the layout with the navigation and the user menu to a signed-in user', function (): void {
    $user = User::factory()->create(['name' => 'Ada Lovelace']);

    $this->actingAs($user)
        ->get('/react/posts')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filament.layout.user.name', 'Ada Lovelace')
            ->where('filament.layout.maxContentWidthClass', 'fi-width-7xl')
            ->where('filament.layout.navigation', fn ($groups): bool => collect($groups)
                ->flatMap(fn (array $group): array => $group['items'])
                ->contains(fn (array $item): bool => ($item['label'] === 'Posts') && $item['isActive'] && ($item['url'] === 'http://localhost/react/posts')))
            ->where('filament.layout.userMenu.itemsAfterThemeSwitcher', fn ($items): bool => collect($items)
                ->contains(fn (array $item): bool => ($item['name'] === 'logout') && $item['shouldPostToUrl'] && ($item['url'] === 'http://localhost/react/logout')))
            ->where('filament.layout.userMenu.themeSwitcher.defaultTheme', 'system')
            ->etc());
});

it('signs out', function (): void {
    $this->actingAs(User::factory()->create())
        ->post('/react/logout')
        ->assertRedirect('/react/login');

    $this->assertGuest();
});

it('signs in, navigates, switches the theme and signs out in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $user = User::factory()->create(['password' => bcrypt('secret')]);

    $page = visit("/{$panel}/posts");

    $page
        ->assertSee('Sign in')
        ->assertPathIs("/{$panel}/login")
        ->screenshot(filename: "inertia-{$panel}-login")
        ->type('[id="form.email"]', $user->email)
        ->type('[id="form.password"]', 'wrong')
        ->click('.fi-sc-form button[type="submit"]')
        ->assertSee('These credentials do not match our records.')
        ->clear('[id="form.password"]')
        ->type('[id="form.password"]', 'secret')
        ->click('.fi-sc-form button[type="submit"]')
        ->assertSee('No posts')
        ->assertPathIs("/{$panel}/posts")
        ->assertVisible('.fi-sidebar-nav')
        ->screenshot(filename: "inertia-{$panel}-shell")
        ->click('.fi-sidebar-item-btn:has-text("Actions")')
        ->assertSee('Greet')
        ->assertPathIs("/{$panel}/actions")
        ->click('.fi-user-menu-trigger')
        ->click('[aria-label="Enable dark theme"]')
        ->assertScript('document.documentElement.classList.contains("dark")', true)
        ->assertScript('localStorage.getItem("filament:theme:mode")', 'dark')
        ->screenshot(filename: "inertia-{$panel}-shell-dark")
        ->click('.fi-user-menu-trigger')
        ->click('Sign out')
        ->assertSee('Sign in')
        ->assertPathIs("/{$panel}/login")
        ->assertNoJavaScriptErrors();

    $this->assertGuest();
})->with(['react', 'vue']);

it('signs in to the intended page, runs header actions, switches the theme and signs out in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $user = User::factory()->create(['password' => bcrypt('secret')]);

    visit("/{$panel}/actions")
        ->assertSee('Sign in')
        ->assertPathIs("/{$panel}/login")
        ->type('[id="form.email"]', $user->email)
        ->type('[id="form.password"]', 'wrong')
        ->click('.fi-sc-form button[type="submit"]')
        ->assertSee('These credentials do not match our records.')
        ->clear('[id="form.password"]')
        ->type('[id="form.password"]', 'secret')
        ->click('.fi-sc-form button[type="submit"]')
        ->assertPathIs("/{$panel}/actions")
        ->assertVisible('.fi-sidebar-nav')
        ->assertPresent('.fi-sidebar-item.fi-active a[href$="/actions"]')
        ->screenshot(filename: "inertia-{$panel}-shell")
        ->click('.fi-header-actions-ctn button:has-text("Greet")')
        ->assertSee('Hello from ActionsPage')
        ->click('.fi-no-notification-close-btn')
        ->click('.fi-header-actions-ctn .fi-dropdown-trigger button')
        ->click('[role="menuitem"]:has-text("Archive")')
        ->assertSee('Archived')
        ->click('.fi-user-menu-trigger')
        ->click('[aria-label="Enable dark theme"]')
        ->assertScript('document.documentElement.classList.contains("dark")', true)
        ->assertScript('localStorage.getItem("filament:theme:mode")', 'dark')
        ->click('.fi-user-menu-trigger')
        ->click('Sign out')
        ->assertSee('Sign in')
        ->assertPathIs("/{$panel}/login")
        ->assertNoJavaScriptErrors();

    $this->assertGuest();
})->with(['react', 'vue']);
