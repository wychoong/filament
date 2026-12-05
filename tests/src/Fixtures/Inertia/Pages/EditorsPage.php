<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Forms\Components\CodeEditor;
use Filament\Forms\Components\CodeEditor\Enums\Language;
use Filament\Forms\Components\MarkdownEditor;
use Filament\Forms\Components\RichEditor;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Schema;

/**
 * The rich, markdown and code editors in a `react()` panel, saved as HTML, markdown and code.
 */
class EditorsPage extends Page
{
    protected static ?string $slug = 'editors';

    protected static ?string $title = 'Editors';

    protected static bool $shouldRegisterNavigation = false;

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill([
            'body' => '<p>Hello <strong>world</strong></p>',
            'notes' => '# Notes',
            'snippet' => '<?php echo 1;',
            'readonly_notes' => 'Some **bold** text',
        ]);
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                RichEditor::make('body')
                    ->required(),
                MarkdownEditor::make('notes'),
                CodeEditor::make('snippet')
                    ->language(Language::Php),
                MarkdownEditor::make('readonly_notes')
                    ->disabled(),
            ])
            ->statePath('data');
    }

    public function content(Schema $schema): Schema
    {
        return $schema
            ->components([
                Form::make([EmbeddedSchema::make('form')])
                    ->id('form')
                    ->livewireSubmitHandler('save')
                    ->footer([
                        Actions::make([
                            Action::make('save')
                                ->submit('save'),
                        ]),
                    ]),
            ]);
    }

    public function save(): void
    {
        $data = $this->form->getState();

        cache()->forever('inertia.editors.saved', ['body' => $data['body'], 'notes' => $data['notes'], 'snippet' => $data['snippet']]);

        Notification::make()
            ->title('Saved editors')
            ->success()
            ->send();
    }
}
