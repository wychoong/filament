<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Actions\ViewAction;
use Filament\Inertia\Pages\Page;
use Filament\Infolists\Components\TextEntry;
use Filament\Schemas\Components\EmbeddedTable;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\ColorColumn;
use Filament\Tables\Columns\ColumnGroup;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\Summarizers\Range;
use Filament\Tables\Columns\Summarizers\Sum;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Columns\ViewColumn;
use Filament\Tables\Concerns\InteractsWithTable;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Grouping\Group;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Models\Post;

/**
 * A table with the display column types (text, icon, image, colour), a column group, toggleable columns,
 * summaries and a grouping, next to a view column, whose cells show the "not available" placeholder.
 */
class ColumnsPage extends Page implements HasTable
{
    use InteractsWithTable;

    protected static ?string $slug = 'columns';

    protected static ?string $title = 'Columns';

    protected static bool $shouldRegisterNavigation = false;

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
            ->recordActions([
                ViewAction::make('preview')
                    ->schema([
                        TextEntry::make('title'),
                        TextEntry::make('rating'),
                    ]),
            ])
            ->groups([
                Group::make('title2')
                    ->label('Kind')
                    ->collapsible(),
            ])
            ->columns([
                TextColumn::make('title')
                    ->description(fn (Post $record): string => "Rated {$record->rating}")
                    ->icon(Heroicon::OutlinedStar)
                    ->copyable()
                    ->copyMessage('Copied the title'),
                TextColumn::make('content')
                    ->words(2)
                    ->placeholder('No content')
                    ->toggleable()
                    ->url(fn (Post $record): string => "https://example.com/posts/{$record->getKey()}", shouldOpenInNewTab: true),
                ColumnGroup::make('Details', [
                    TextColumn::make('rating')
                        ->numeric()
                        ->action($this->getFeatureAction())
                        ->summarize([
                            Sum::make()->label('Total'),
                            Range::make()->label('Range'),
                        ]),
                    TextColumn::make('tags')
                        ->badge()
                        ->toggleable(isToggledHiddenByDefault: true),
                ]),
                IconColumn::make('is_published')
                    ->boolean(),
                ImageColumn::make('images')
                    ->state(fn (Post $record): array => [
                        "https://example.com/{$record->getKey()}/one.png",
                        "https://example.com/{$record->getKey()}/two.png",
                        "https://example.com/{$record->getKey()}/three.png",
                    ])
                    ->circular()
                    ->stacked()
                    ->limit(2)
                    ->limitedRemainingText(),
                ImageColumn::make('image')
                    ->defaultImageUrl('https://example.com/default.png'),
                ColorColumn::make('color')
                    ->state(fn (Post $record): string => ($record->rating > 5) ? '#ff0000' : 'red; background: url(x)')
                    ->copyable()
                    ->copyMessage('Copied the colour'),
                ViewColumn::make('custom')
                    ->view('fixtures.custom-column'),
            ]);
    }

    protected function getFeatureAction(): Action
    {
        return Action::make('feature')
            ->requiresConfirmation()
            ->action(fn (Post $record) => $record->update(['title' => "Featured: {$record->title}"]));
    }
}
