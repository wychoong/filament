<?php

namespace Filament\Tests\Fixtures\Inertia\Resources\Users;

use Filament\Forms\Components\TextInput;
use Filament\Navigation\NavigationItem;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Filament\Tests\Fixtures\Inertia\Resources\Users\Pages\EditUser;
use Filament\Tests\Fixtures\Inertia\Resources\Users\Pages\ListUsers;
use Filament\Tests\Fixtures\Inertia\Resources\Users\RelationManagers\PostsRelationManager;
use Filament\Tests\Fixtures\Inertia\Resources\Users\RelationManagers\PublishedPostsRelationManager;
use Filament\Tests\Fixtures\Models\User;
use Illuminate\Database\Eloquent\Model;

class UserResource extends Resource
{
    protected static ?string $model = User::class;

    public static function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                TextInput::make('name')
                    ->required(),
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('name'),
            ]);
    }

    /**
     * Replaces the relation managers in a test, such as with a relation group.
     *
     * @var array<mixed> | null
     */
    public static ?array $relationsUsing = null;

    /**
     * A user whose record a test forbids editing, so its page (and the routes below it) refuse it.
     */
    public static ?string $forbiddenName = null;

    public static function canEdit(Model $record): bool
    {
        return $record->getAttribute('name') !== static::$forbiddenName;
    }

    public static function getRelations(): array
    {
        return static::$relationsUsing ?? [
            PostsRelationManager::class,
            PublishedPostsRelationManager::class,
        ];
    }

    /**
     * The edit page, and a plain item linking to the list, so a browser can move between sub-navigation items.
     *
     * Untyped, so the parameter accepts the Inertia driver's page as well as the Livewire one.
     */
    public static function getRecordSubNavigation($page): array
    {
        return [
            ...$page->generateNavigationItems([
                EditUser::class,
            ]),
            NavigationItem::make('All users')
                ->url(ListUsers::getUrl()),
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => ListUsers::route('/'),
            'edit' => EditUser::route('/{record}/edit'),
        ];
    }
}
