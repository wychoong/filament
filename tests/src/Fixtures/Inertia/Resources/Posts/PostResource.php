<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Posts;

use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Expressions\When;
use Filament\Schemas\Schema;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\Pages\CreatePost;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\Pages\EditPost;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\Pages\ListPosts;
use Filament\Tests\Fixtures\Models\Post;

class PostResource extends Resource
{
    protected static ?string $model = Post::class;

    public static function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                Section::make('Post')
                    ->columns(2)
                    ->schema([
                        TextInput::make('title')
                            ->required()
                            ->maxLength(255),
                        TextInput::make('rating')
                            ->numeric()
                            ->minValue(0)
                            ->maxValue(10)
                            ->suffix('/ 10'),
                        Textarea::make('content')
                            ->columnSpanFull(),
                        Toggle::make('is_published'),
                        DateTimePicker::make('published_at')
                            ->visible(When::field('is_published')->truthy()),
                        Select::make('string_backed_enum')
                            ->label('Kind')
                            ->options([
                                'one' => 'One',
                                'two' => 'Two',
                            ])
                            ->native(),
                    ]),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => ListPosts::route('/'),
            'create' => CreatePost::route('/create'),
            'edit' => EditPost::route('/{record}/edit'),
        ];
    }
}
