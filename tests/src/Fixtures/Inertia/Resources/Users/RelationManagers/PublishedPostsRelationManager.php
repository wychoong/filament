<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Users\RelationManagers;

use BackedEnum;
use Filament\Inertia\Resources\RelationManagers\RelationManager;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

class PublishedPostsRelationManager extends RelationManager
{
    protected static string $relationship = 'publishedPosts';

    protected static ?string $title = 'Published posts';

    protected static string | BackedEnum | null $icon = Heroicon::OutlinedNewspaper;

    protected static ?string $badgeColor = 'success';

    public static function getBadge(Model $ownerRecord, string $pageClass): ?string
    {
        return (string) $ownerRecord->publishedPosts()->count();
    }

    public function table(Table $table): Table
    {
        return $table
            ->recordTitleAttribute('title')
            ->columns([
                TextColumn::make('title')
                    ->searchable(),
            ]);
    }
}
