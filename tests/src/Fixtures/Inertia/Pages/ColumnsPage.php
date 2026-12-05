<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Inertia\Pages\Page;
use Filament\Schemas\Components\EmbeddedTable;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\CheckboxColumn;
use Filament\Tables\Columns\ColorColumn;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\SelectColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Columns\TextInputColumn;
use Filament\Tables\Columns\ToggleColumn;
use Filament\Tables\Columns\ViewColumn;
use Filament\Tables\Concerns\InteractsWithTable;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Models\Post;

/**
 * A table with column types the React front end renders (`TextColumn`, `IconColumn`) next to the ones it
 * does not render yet, whose cells show the "not available" placeholder.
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
            ->columns([
                TextColumn::make('title')
                    ->description(fn (Post $record): string => "Rated {$record->rating}")
                    ->icon(Heroicon::OutlinedStar)
                    ->copyable()
                    ->copyMessage('Copied the title'),
                TextColumn::make('content')
                    ->words(2)
                    ->placeholder('No content')
                    ->url(fn (Post $record): string => "https://example.com/posts/{$record->getKey()}", shouldOpenInNewTab: true),
                TextColumn::make('rating')
                    ->numeric()
                    ->action($this->getFeatureAction()),
                TextColumn::make('tags')
                    ->badge(),
                IconColumn::make('is_published')
                    ->boolean(),
                ToggleColumn::make('is_published_toggle')
                    ->state(fn (Post $record): bool => (bool) $record->is_published),
                TextInputColumn::make('rating_input')
                    ->state(fn (Post $record): ?int => $record->rating),
                SelectColumn::make('string_backed_enum')
                    ->options(['one' => 'One', 'two' => 'Two']),
                CheckboxColumn::make('is_published_checkbox')
                    ->state(fn (Post $record): bool => (bool) $record->is_published),
                ImageColumn::make('image'),
                ColorColumn::make('color'),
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
