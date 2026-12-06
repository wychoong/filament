<?php

use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;

uses(InertiaTestCase::class);

it('signs in, lists, searches, creates, edits and deletes a record in the browser', function (string $panel): void {
    Artisan::call('filament:assets');

    $user = User::factory()->create(['password' => bcrypt('secret')]);

    Post::factory()->create(['title' => 'Existing post']);
    Post::factory()->create(['title' => 'Another post']);

    $closeNotification = '.fi-no-notification-close-btn';

    $page = visit("/{$panel}/posts");

    $page
        ->assertPathIs("/{$panel}/login")
        ->assertSee('Sign in')
        ->type('[id="form.email"]', $user->email)
        ->type('[id="form.password"]', 'secret')
        ->click('.fi-sc-form button[type="submit"]')
        ->assertPathIs("/{$panel}/posts")
        ->assertSee('Existing post')
        ->assertSee('Another post')
        ->type('.fi-ta-search-field input', 'Existing')
        ->assertSee('Showing 1 result')
        ->assertDontSee('Another post')
        ->assertQueryStringHas('search', 'Existing')
        ->click('New post')
        ->assertPathIs("/{$panel}/posts/create")
        ->assertSee('Create Post')
        ->click('.fi-sc-form button[type="submit"]')
        ->assertSee('The title field is required.')
        ->type('[id="form.title"]', 'Slice post')
        ->type('[id="form.rating"]', '7')
        ->click('.fi-sc-form button[type="submit"]')
        ->assertSee('Edit Post')
        ->assertSee('Created')
        ->click($closeNotification)
        ->assertValue('[id="form.title"]', 'Slice post')
        ->clear('[id="form.title"]')
        ->type('[id="form.title"]', 'Slice post renamed')
        ->click('Save changes')
        ->assertSee('Saved')
        ->click($closeNotification)
        ->click('.fi-header .fi-btn:has-text("Delete")')
        ->assertSee('Are you sure you would like to do this?')
        ->click('.fi-modal-footer-actions button[type="submit"]')
        ->assertPathIs("/{$panel}/posts")
        ->assertSee('Deleted')
        ->assertDontSee('Slice post renamed')
        ->assertNoJavaScriptErrors();

    $post = Post::withTrashed()->where('title', 'Slice post renamed')->sole();

    expect($post->rating)->toBe(7);

    $this->assertSoftDeleted($post);
})->with(['react', 'vue']);
