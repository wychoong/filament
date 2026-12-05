<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\EmbeddedTable;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\CheckboxColumn;
use Filament\Tables\Columns\SelectColumn;
use Filament\Tables\Columns\TextInputColumn;
use Filament\Tables\Columns\ToggleColumn;
use Filament\Tables\Concerns\InteractsWithTable;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Filters\Filter;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Models\Post;
use Illuminate\Database\Eloquent\Builder;

/**
 * Editable columns, saved through the page's `column` endpoint: a validated text input, a select, a toggle that is
 * disabled for some records, a checkbox with its own update logic, and a hidden and a disabled column, on a table
 * whose query leaves out posts rated 100 or more.
 */
class EditableColumnsPage extends Page implements HasTable
{
    use InteractsWithTable;

    protected static ?string $slug = 'editable-columns';

    protected static ?string $title = 'Editable columns';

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
            ->query(Post::query()->where('rating', '<', 100))
            ->defaultSort('id')
            ->columns([
                TextInputColumn::make('title')
                    ->rules(['required', 'max:20'])
                    ->afterStateUpdated(fn (Post $record) => Notification::make()->title("Saved {$record->title}")->success()->send()),
                SelectColumn::make('string_backed_enum')
                    ->options(['one' => 'One', 'two' => 'Two']),
                ToggleColumn::make('is_published')
                    ->disabled(fn (Post $record): bool => $record->rating === 99),
                CheckboxColumn::make('is_rated')
                    ->state(fn (Post $record): bool => $record->rating > 0)
                    ->updateStateUsing(fn (Post $record, bool $state) => $record->update(['rating' => $state ? 1 : 0])),
                TextInputColumn::make('title2')
                    ->hidden(),
                TextInputColumn::make('content')
                    ->disabled(),
            ])
            ->filters([
                Filter::make('published')
                    ->query(fn (Builder $query): Builder => $query->where('is_published', true)),
            ]);
    }
}
