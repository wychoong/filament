<?php

use Filament\Inertia\Http\Controllers\PageController;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Inertia\Testing\AssertableInertia;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

/**
 * @return array<string, array<string, mixed>>
 */
function editorsPageFields(): array
{
    $page = test()->get('/react/editors')->assertOk()->viewData('page')['props']['page'];
    $fields = [];

    $walk = function (array $schema) use (&$walk, &$fields): void {
        foreach ($schema['components'] ?? [] as $component) {
            if (filled($component['statePath'] ?? null)) {
                $fields[$component['statePath']] = $component;
            }

            foreach ($component['schemas'] ?? [] as $child) {
                $walk($child);
            }
        }
    };

    $walk($page['content']);

    return $fields;
}

it('sends the editors\' configuration and their state', function (): void {
    $fields = editorsPageFields();

    $body = $fields['data.body'];
    expect($body['type'])->toBe('filament-forms::components.rich-editor')
        ->and(collect($body['props']['toolbar'])->flatten(1)->pluck('name')->all())->toContain('bold', 'italic', 'h2', 'bulletList', 'undo')
        ->and(collect($body['props']['toolbar'])->flatten(1)->firstWhere('name', 'bold')['jsHandler'])->toBe('$getEditor()?.chain().focus().toggleBold().run()')
        ->and(collect($body['props']['toolbar'])->flatten(1)->firstWhere('name', 'bold')['icon'])->not->toBeNull()
        ->and($body['props']['wrapperAttributes']['class'])->toBe('fi-fo-rich-editor');

    expect($fields['data.notes']['type'])->toBe('filament-forms::components.markdown-editor')
        ->and($fields['data.notes']['props']['toolbarButtons'][0])->toContain('bold')
        ->and($fields['data.notes']['props']['translations'])->toHaveKey('tools')
        ->and($fields['data.readonly_notes']['props']['disabledHtml'])->toContain('<strong>bold</strong>')
        ->and($fields['data.snippet']['type'])->toBe('filament-forms::components.code-editor')
        ->and($fields['data.snippet']['props']['language'])->toBe('php');

    $this->get('/react/editors')->assertInertia(fn (AssertableInertia $page) => $page
        ->where('page.state.data.body.type', 'doc')
        ->where('page.state.data.notes', '# Notes')
        ->etc());
});

it('saves the rich editor\'s TipTap document as HTML', function (): void {
    $this->post('/react/editors', [
        '_method_name' => 'save',
        '_state' => ['data' => [
            'body' => ['type' => 'doc', 'content' => [['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'Saved', 'marks' => [['type' => 'italic']]]]]]],
            'notes' => '**Hi**',
            'snippet' => '<?php echo 2;',
        ]],
    ], [PageController::ENDPOINT_HEADER => 'submit', 'X-Inertia' => 'true'])
        ->assertOk()
        ->assertJsonPath('props.filament.notifications.0.title.html', 'Saved editors');

    expect(cache('inertia.editors.saved'))->toBe(['body' => '<p><em>Saved</em></p>', 'notes' => '**Hi**', 'snippet' => '<?php echo 2;']);
});

it('edits the three editors in the browser and saves them', function (string $panel): void {
    Artisan::call('filament:assets');

    $page = visit("/{$panel}/editors");

    $page->assertPresent('.fi-fo-rich-editor .ProseMirror')
        ->assertSeeIn('.fi-fo-rich-editor .ProseMirror', 'Hello')
        ->assertPresent('.fi-fo-markdown-editor .EasyMDEContainer')
        ->assertPresent('.fi-fo-code-editor .cm-editor')
        ->assertSeeIn('.fi-fo-markdown-editor.fi-disabled strong', 'bold')
        ->click('.fi-fo-rich-editor .ProseMirror')
        ->keys('.fi-fo-rich-editor .ProseMirror', 'End')
        ->typeSlowly('.fi-fo-rich-editor .ProseMirror', ' again', 10)
        ->assertPresent('[data-rich-editor-tool="bold"].fi-active')
        ->click('[data-rich-editor-tool="bold"]')
        ->assertNotPresent('[data-rich-editor-tool="bold"].fi-active')
        ->typeSlowly('.fi-fo-rich-editor .ProseMirror', ' plain', 10)
        ->click('.fi-fo-code-editor .cm-content')
        ->keys('.fi-fo-code-editor .cm-content', 'End')
        ->typeSlowly('.fi-fo-code-editor .cm-content', ' // changed', 10)
        ->screenshot(filename: $panel === 'react' ? 'inertia-editors' : 'inertia-vue-editors')
        ->click('Save')
        ->assertSee('Saved editors')
        ->assertNoJavaScriptErrors();

    $saved = cache('inertia.editors.saved');

    expect($saved['body'])->toBe('<p>Hello <strong>world again</strong> plain</p>')
        ->and($saved['snippet'])->toContain('// changed');
})->with(['react', 'vue'])->group('browser');
