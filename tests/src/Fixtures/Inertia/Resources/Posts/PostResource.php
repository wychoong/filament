<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Posts;

use Filament\Actions\Action;
use Filament\Actions\DeleteAction;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Infolists\Components\CodeEntry;
use Filament\Infolists\Components\ColorEntry;
use Filament\Infolists\Components\IconEntry;
use Filament\Infolists\Components\ImageEntry;
use Filament\Infolists\Components\KeyValueEntry;
use Filament\Infolists\Components\RepeatableEntry;
use Filament\Infolists\Components\RepeatableEntry\TableColumn;
use Filament\Infolists\Components\TextEntry;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Expressions\When;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\Pages\CreatePost;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\Pages\EditPost;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\Pages\ListPosts;
use Filament\Tests\Fixtures\Inertia\Resources\Posts\Pages\ViewPost;
use Filament\Tests\Fixtures\Models\Post;
use Illuminate\Database\Eloquent\Model;

class PostResource extends Resource
{
    protected static ?string $model = Post::class;

    /**
     * Searched by title in the global search; the record title (and so page headings) stays the default.
     *
     * @return array<string>
     */
    public static function getGloballySearchableAttributes(): array
    {
        return ['title'];
    }

    public static function getGlobalSearchResultTitle(Model $record): string
    {
        return $record->getAttribute('title');
    }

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

    /**
     * Every infolist entry type, with the entry wrapper's hint, helper text, inline label, URL and affix actions.
     */
    public static function infolist(Schema $schema): Schema
    {
        return $schema
            ->components([
                Section::make('Post')
                    ->columns(2)
                    ->schema([
                        TextEntry::make('title')
                            ->hint('The headline')
                            ->hintIcon(Heroicon::OutlinedInformationCircle, tooltip: 'Shown everywhere')
                            ->helperText('Shown in lists')
                            ->copyable()
                            ->copyMessage('Copied the title'),
                        TextEntry::make('tags')
                            ->badge()
                            ->color('success')
                            ->listWithLineBreaks()
                            ->limitList(1)
                            ->expandableLimitedList(),
                        TextEntry::make('content')
                            ->placeholder('No content')
                            ->inlineLabel()
                            ->suffixAction(
                                Action::make('clearContent')
                                    ->icon(Heroicon::XMark)
                                    ->requiresConfirmation()
                                    ->action(fn (Post $record) => $record->update(['content' => null])),
                            ),
                        TextEntry::make('rating')
                            ->numeric()
                            ->url(fn (Post $record): string => "https://example.com/ratings/{$record->rating}", shouldOpenInNewTab: true),
                        IconEntry::make('is_published')
                            ->boolean(),
                        ImageEntry::make('cover')
                            ->state('https://example.com/cover.png')
                            ->circular(),
                        ColorEntry::make('color')
                            ->state('#00ff00')
                            ->copyable(),
                        KeyValueEntry::make('config'),
                        CodeEntry::make('json'),
                        RepeatableEntry::make('json_array_of_objects')
                            ->label('Items')
                            ->schema([
                                TextEntry::make('name'),
                            ]),
                        RepeatableEntry::make('items_table')
                            ->state(fn (Post $record): ?array => $record->json_array_of_objects)
                            ->table([
                                TableColumn::make('Name'),
                            ])
                            ->schema([
                                TextEntry::make('name'),
                            ]),
                    ]),
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('title')
                    ->searchable()
                    ->sortable(),
                TextColumn::make('string_backed_enum')
                    ->label('Kind')
                    ->badge(),
                TextColumn::make('published_at')
                    ->dateTime()
                    ->sortable()
                    ->copyable()
                    ->copyMessage('Copied the date')
                    ->tooltip('Copy the date'),
                IconColumn::make('is_published')
                    ->boolean()
                    ->tooltip(fn (bool $state): string => $state ? 'Published' : 'Draft'),
            ])
            ->filters([
                SelectFilter::make('string_backed_enum')
                    ->label('Kind')
                    ->options([
                        'one' => 'One',
                        'two' => 'Two',
                    ]),
            ])
            ->recordActions([
                EditAction::make(),
                DeleteAction::make(),
            ])
            ->toolbarActions([
                DeleteBulkAction::make(),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => ListPosts::route('/'),
            'create' => CreatePost::route('/create'),
            'view' => ViewPost::route('/{record}'),
            'edit' => EditPost::route('/{record}/edit'),
        ];
    }
}
