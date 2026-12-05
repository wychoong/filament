<?php

namespace Filament\Tests\Fixtures\Inertia\Widgets;

use Filament\Actions\DeleteAction;
use Filament\Inertia\Widgets\TableWidget;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Models\Post;

class LatestPosts extends TableWidget
{
    protected static ?int $sort = 2;

    public function table(Table $table): Table
    {
        return $table
            ->query(Post::query())
            ->columns([
                TextColumn::make('title')
                    ->searchable(),
            ])
            ->recordActions([
                DeleteAction::make(),
            ]);
    }
}
