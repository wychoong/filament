<?php

namespace Filament\Tests\Fixtures\Inertia\Widgets;

use Filament\Actions\Action;
use Filament\Actions\DeleteAction;
use Filament\Forms\Components\TextInput;
use Filament\Inertia\Widgets\TableWidget;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Models\Post;
use Illuminate\Support\Str;

class LatestPosts extends TableWidget
{
    protected static ?int $sort = 2;

    protected static ?bool $isLazyLoaded = false;

    public function table(Table $table): Table
    {
        return $table
            ->query(Post::query())
            ->columns([
                TextColumn::make('title')
                    ->searchable(),
            ])
            ->recordActions([
                $this->getRenameAction(),
                DeleteAction::make(),
            ]);
    }

    protected function getRenameAction(): Action
    {
        return Action::make('rename')
            ->fillForm(fn (Post $record): array => ['title' => $record->title])
            ->schema([
                TextInput::make('title')
                    ->required()
                    ->live(onBlur: true)
                    ->afterStateUpdated(fn (Set $set, ?string $state) => $set('title2', Str::slug($state ?? ''))),
                TextInput::make('title2')
                    ->label('Slug'),
            ])
            ->action(fn (Post $record, array $data) => $record->update($data));
    }
}
