<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Actions\DeleteBulkAction;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\EmbeddedTable;
use Filament\Schemas\Schema;
use Filament\Support\Enums\FontWeight;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\Layout\Grid;
use Filament\Tables\Columns\Layout\Panel;
use Filament\Tables\Columns\Layout\Split;
use Filament\Tables\Columns\Layout\Stack;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Concerns\InteractsWithTable;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Models\Post;
use Livewire\Attributes\Url;

/**
 * A table with a columns layout: a split holding a stack and a column, a collapsible panel holding a grid, cards in a
 * content grid, a sortable column, a record action and a bulk action.
 */
class LayoutColumnsPage extends Page implements HasTable
{
    use InteractsWithTable;

    protected static ?string $slug = 'layout-columns';

    protected static ?string $title = 'Layout columns';

    protected static bool $shouldRegisterNavigation = false;

    #[Url(as: 'sort')]
    public ?string $tableSort = null;

    public function content(Schema $schema): Schema
    {
        return $schema
            ->components([
                EmbeddedTable::make(),
            ]);
    }

    public function table(Table $table): Table
    {
        return $table
            ->query(Post::query())
            ->columns([
                Split::make([
                    Stack::make([
                        TextColumn::make('title')
                            ->weight(FontWeight::Bold)
                            ->sortable(),
                        TextColumn::make('rating')
                            ->formatStateUsing(fn (int $state): string => "Rated {$state}")
                            ->sortable(),
                    ])->space(1),
                    IconColumn::make('is_published')
                        ->boolean()
                        ->grow(false),
                ])->from('md'),
                Panel::make([
                    Grid::make(2)
                        ->schema([
                            TextColumn::make('content')
                                ->placeholder('No content'),
                            TextColumn::make('author_id')
                                ->prefix('Author #'),
                        ]),
                ])->collapsible(),
            ])
            ->contentGrid([
                'md' => 2,
                'xl' => 3,
            ])
            ->recordActions([
                Action::make('feature')
                    ->action(fn (Post $record) => Notification::make()->title("Featured {$record->title}")->send()),
            ])
            ->toolbarActions([
                DeleteBulkAction::make(),
            ]);
    }
}
