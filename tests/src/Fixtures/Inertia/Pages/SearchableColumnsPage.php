<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\BulkAction;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\EmbeddedTable;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\SelectColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Concerns\InteractsWithTable;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Grouping\Group;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Models\Post;
use Filament\Tests\Fixtures\Models\User;
use Illuminate\Database\Eloquent\Collection;

/**
 * A select column whose options are searched on the server, and records grouped by kind with group checkboxes for
 * a bulk action, paginated so that a group spans pages.
 */
class SearchableColumnsPage extends Page implements HasTable
{
    use InteractsWithTable;

    protected static ?string $slug = 'searchable-columns';

    protected static ?string $title = 'Searchable columns';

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
            ->defaultSort('id')
            ->defaultGroup(Group::make('title2')->label('Kind'))
            ->paginated([3])
            ->columns([
                TextColumn::make('title'),
                SelectColumn::make('author_id')
                    ->searchableOptions()
                    ->getOptionsSearchResultsUsing(fn (string $search): array => User::query()
                        ->where('name', 'like', "%{$search}%")
                        ->orderBy('name')
                        ->limit(5)
                        ->pluck('name', 'id')
                        ->all())
                    ->getOptionLabelUsing(fn (mixed $value): ?string => User::find($value)?->name),
            ])
            ->toolbarActions([
                BulkAction::make('count')
                    ->action(fn (Collection $records) => Notification::make()->title("Counted {$records->count()}")->send()),
            ]);
    }
}
