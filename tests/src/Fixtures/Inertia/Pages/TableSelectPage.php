<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Forms\Components\ModalTableSelect;
use Filament\Forms\Components\TableSelect;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Schema;
use Filament\Tests\Fixtures\Inertia\Tables\PublishedPostsTable;
use Filament\Tests\Fixtures\Models\Post;

/**
 * Table selects in a `react()` panel: a multiple `TableSelect` limited to three records, a single one, a disabled one,
 * and a multiple `ModalTableSelect` with badges, all over the published posts.
 */
class TableSelectPage extends Page
{
    protected static ?string $slug = 'table-select';

    protected static ?string $title = 'Table select';

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill();
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                TableSelect::make('posts')
                    ->label('Posts')
                    ->model(Post::class)
                    ->tableConfiguration(PublishedPostsTable::class)
                    ->multiple()
                    ->maxItems(3),
                TableSelect::make('featured')
                    ->label('Featured post')
                    ->model(Post::class)
                    ->tableConfiguration(PublishedPostsTable::class),
                TableSelect::make('locked')
                    ->label('Locked')
                    ->model(Post::class)
                    ->tableConfiguration(PublishedPostsTable::class)
                    ->disabled(),
                ModalTableSelect::make('related')
                    ->label('Related posts')
                    ->model(Post::class)
                    ->tableConfiguration(PublishedPostsTable::class)
                    ->multiple()
                    ->badge()
                    ->getOptionLabelsUsing(fn (array $values): array => Post::query()->whereKey($values)->pluck('title', 'id')->all()),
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

        Notification::make()
            ->title('Saved selection')
            ->body(json_encode([
                'posts' => array_values($data['posts'] ?? []),
                'featured' => $data['featured'] ?? null,
                'related' => array_values($data['related'] ?? []),
            ]))
            ->success()
            ->send();
    }
}
