#!/usr/bin/env bash
#
# Creates a Laravel application outside the repository that serves a `->react()` Filament panel from this
# checkout's packages, so the Inertia front end can be tried without building anything in the application.
#
#   bin/setup-inertia-demo.sh [--without-livewire | --without-inertia] [--vue] [--fresh] [directory]
#
#   directory           Where to create the application (default: ../filament-inertia-demo, next to the repository).
#   --without-livewire  Install `filament/filament` and `filament/inertia` only, so `livewire/livewire` is not installed.
#   --without-inertia   Install `filament/filament` and `filament/livewire` only, and serve the panel with Livewire.
#   --vue               Serve the panel with the Inertia driver's Vue front end (`->vue()`) instead of React.
#   --fresh             Delete the directory first.
#
# Extra Composer flags can be given in `DEMO_COMPOSER_FLAGS` (for example `--prefer-source` where GitHub's archive
# downloads are not reachable). Re-running the script updates the packages, the demo files and the published assets,
# and keeps the database unless `--fresh` is given.

set -euo pipefail

REPOSITORY="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIRECTORY=""
DRIVERS=both
FRESH=0
INERTIA_FRONTEND=react

for argument in "$@"; do
    case "$argument" in
        --without-livewire) DRIVERS=inertia ;;
        --without-inertia) DRIVERS=livewire ;;
        --fresh) FRESH=1 ;;
        --vue) INERTIA_FRONTEND=vue ;;
        -h|--help) sed -n '3,16p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
        -*) echo "Unknown option: $argument" >&2; exit 1 ;;
        *) DIRECTORY="$argument" ;;
    esac
done

DIRECTORY="${DIRECTORY:-$REPOSITORY/../filament-inertia-demo}"
COMPOSER_FLAGS=(--no-interaction ${DEMO_COMPOSER_FLAGS:-})

case "$(cd "$(dirname "$DIRECTORY")" 2>/dev/null && pwd)/" in
    "$REPOSITORY"/*) echo "The demo application must be created outside the repository." >&2; exit 1 ;;
esac

if [ "$FRESH" = 1 ] && [ -d "$DIRECTORY" ]; then
    echo "Deleting $DIRECTORY..."
    rm -rf "$DIRECTORY"
fi

if [ ! -f "$DIRECTORY/artisan" ]; then
    echo "Creating a Laravel application in $DIRECTORY..."
    composer create-project laravel/laravel "$DIRECTORY" --no-install --no-scripts "${COMPOSER_FLAGS[@]}"
fi

DIRECTORY="$(cd "$DIRECTORY" && pwd)"
cd "$DIRECTORY"

echo "Requiring the packages from $REPOSITORY/packages..."

composer config repositories.filament path "$REPOSITORY/packages/*"
composer config minimum-stability dev
composer config prefer-stable true

# The drivers are separate packages: `filament/livewire` is the only one that requires `livewire/livewire`, and
# `filament/inertia` the only one that requires `inertiajs/inertia-laravel`.
case "$DRIVERS" in
    inertia) PACKAGES=(filament/filament:@dev filament/inertia:@dev) UNWANTED=(filament/livewire livewire/livewire danharrin/livewire-rate-limiting) ;;
    livewire) PACKAGES=(filament/filament:@dev filament/livewire:@dev) UNWANTED=(filament/inertia inertiajs/inertia-laravel) ;;
    *) PACKAGES=(filament/filament:@dev filament/inertia:@dev filament/livewire:@dev) UNWANTED=() ;;
esac

for package in "${UNWANTED[@]}"; do
    if grep -q "\"$package\"" composer.json; then
        composer remove "$package" --no-update "${COMPOSER_FLAGS[@]}"
    fi
done

# `CodeEntry` (the kitchen sink's view page) highlights code with Phiki, which applications install themselves.
composer require "${PACKAGES[@]}" phiki/phiki:^2.0 --no-update "${COMPOSER_FLAGS[@]}"
# Scripts (`package:discover`) boot the application, so they run once the demo files below are written.
composer update --no-scripts "${COMPOSER_FLAGS[@]}"

if [ ! -f .env ]; then
    cp .env.example .env
fi

set_env() {
    if grep -q "^#\? \?$1=" .env; then
        sed -i.bak "s|^#\? \?$1=.*|$1=$2|" .env && rm -f .env.bak
    else
        echo "$1=$2" >> .env
    fi
}

set_env APP_NAME '"Filament Inertia demo"'
set_env APP_ENV local
set_env APP_URL http://127.0.0.1:8000
set_env DB_CONNECTION sqlite
set_env DB_DATABASE "$DIRECTORY/database/database.sqlite"
set_env SESSION_DRIVER file
set_env CACHE_STORE file
set_env QUEUE_CONNECTION sync


echo "Writing the demo panel, model and resource..."

mkdir -p app/Providers/Filament app/Filament/Resources/Tasks/Pages database/migrations

cat > app/Providers/Filament/DemoPanelProvider.php <<'PHP'
<?php

namespace App\Providers\Filament;

use App\Filament\Pages\GadgetCards;
use App\Filament\Resources\Gadgets\GadgetResource;
use App\Filament\Resources\Tasks\TaskResource;
use App\Filament\Widgets\TasksByPriority;
use App\Filament\Widgets\TasksOverview;
use App\Filament\Widgets\UrgentTasks;
use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\AuthenticateSession;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Pages\Dashboard;
use Filament\Panel;
use Filament\PanelProvider;
use Filament\Support\Colors\Color;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\View\Middleware\ShareErrorsFromSession;

class DemoPanelProvider extends PanelProvider
{
    public function panel(Panel $panel): Panel
    {
        return $panel
            ->default()
            ->id('admin')
            ->path('admin')
            ->__FRONTEND__()
            ->login()
            ->databaseNotifications()
            ->globalSearchKeyBindings(['mod+k'])
            ->colors([
                'primary' => Color::Indigo,
            ])
            ->resources([
                TaskResource::class,
                GadgetResource::class,
            ])
            ->pages([
                Dashboard::class,
                GadgetCards::class,
            ])
            ->widgets([
                TasksOverview::class,
                UrgentTasks::class,
                TasksByPriority::class,
            ])
            ->middleware([
                EncryptCookies::class,
                AddQueuedCookiesToResponse::class,
                StartSession::class,
                AuthenticateSession::class,
                ShareErrorsFromSession::class,
                class_exists(PreventRequestForgery::class) ? PreventRequestForgery::class : VerifyCsrfToken::class,
                SubstituteBindings::class,
                DisableBladeIconComponents::class,
                DispatchServingFilamentEvent::class,
            ])
            ->authMiddleware([
                Authenticate::class,
            ]);
    }
}
PHP

cat > app/Models/Task.php <<'PHP'
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Task extends Model
{
    protected $guarded = [];

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    public function subtasks(): HasMany
    {
        return $this->hasMany(Subtask::class);
    }

    protected function casts(): array
    {
        return [
            'is_urgent' => 'boolean',
            'due_on' => 'date',
        ];
    }
}
PHP

cat > app/Models/Comment.php <<'PHP'
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Comment extends Model
{
    protected $guarded = [];
}
PHP

cat > app/Models/Subtask.php <<'PHP'
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Subtask extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'is_done' => 'boolean',
        ];
    }
}
PHP

cat > database/migrations/2026_01_01_000002_create_subtasks_table.php <<'PHP'
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('subtasks', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('task_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->boolean('is_done')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('subtasks');
    }
};
PHP

cat > database/migrations/2026_01_01_000001_create_comments_table.php <<'PHP'
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('comments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('task_id')->constrained()->cascadeOnDelete();
            $table->text('body');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('comments');
    }
};
PHP

cat > database/migrations/2026_01_01_000000_create_tasks_table.php <<'PHP'
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tasks', function (Blueprint $table): void {
            $table->id();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('status')->default('todo');
            $table->text('completion_note')->nullable();
            $table->unsignedTinyInteger('priority')->default(3);
            $table->boolean('is_urgent')->default(false);
            $table->date('due_on')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tasks');
    }
};
PHP

cat > app/Filament/Resources/Tasks/TaskResource.php <<'PHP'
<?php

namespace App\Filament\Resources\Tasks;

use App\Filament\Resources\Tasks\Pages\CreateTask;
use App\Filament\Resources\Tasks\Pages\EditTask;
use App\Filament\Resources\Tasks\Pages\ListTasks;
use App\Models\Task;
use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Actions\BulkAction;
use Filament\Actions\DeleteAction;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\DatePicker;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Expressions\When;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Collection;

class TaskResource extends Resource
{
    protected static ?string $model = Task::class;

    /**
     * Tasks are found by title in the global search.
     *
     * @return array<string>
     */
    public static function getGloballySearchableAttributes(): array
    {
        return ['title'];
    }

    public static function getGlobalSearchResultTitle(\Illuminate\Database\Eloquent\Model $record): string
    {
        return $record->getAttribute('title');
    }

    protected static string | \BackedEnum | null $navigationIcon = Heroicon::OutlinedCheckCircle;

    /**
     * @var array<string, string>
     */
    public const STATUSES = [
        'todo' => 'To do',
        'doing' => 'In progress',
        'done' => 'Done',
    ];

    public static function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                Section::make('Task')
                    ->columns(2)
                    ->schema([
                        TextInput::make('title')
                            ->required()
                            ->maxLength(255)
                            ->columnSpanFull(),
                        Select::make('status')
                            ->options(static::STATUSES)
                            ->default('todo')
                            ->required()
                            ->native()
                            // A server-side reactive field: changing it re-renders the schema.
                            ->live(),
                        TextInput::make('priority')
                            ->numeric()
                            ->minValue(1)
                            ->maxValue(5)
                            ->default(3)
                            ->suffix('/ 5'),
                        Textarea::make('completion_note')
                            ->helperText('Shown by a server refresh when the status is "Done".')
                            ->visible(fn (Get $get): bool => $get('status') === 'done')
                            ->columnSpanFull(),
                        Toggle::make('is_urgent')
                            ->label('Urgent'),
                        DatePicker::make('due_on')
                            ->helperText('Shown in the browser, without a request, when the task is urgent.')
                            ->visible(When::field('is_urgent')->truthy()),
                        Textarea::make('description')
                            ->columnSpanFull(),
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
                TextColumn::make('status')
                    ->badge()
                    ->formatStateUsing(fn (string $state): string => static::STATUSES[$state] ?? $state)
                    ->color(fn (string $state): string => match ($state) {
                        'done' => 'success',
                        'doing' => 'warning',
                        default => 'gray',
                    }),
                TextColumn::make('priority')
                    ->sortable(),
                IconColumn::make('is_urgent')
                    ->label('Urgent')
                    ->boolean(),
                TextColumn::make('due_on')
                    ->date()
                    ->sortable(),
            ])
            ->defaultSort('id')
            ->filters([
                SelectFilter::make('status')
                    ->options(static::STATUSES),
            ])
            ->recordActions([
                EditAction::make(),
                ActionGroup::make([
                    static::getPostponeAction(),
                    DeleteAction::make(),
                ]),
            ])
            ->toolbarActions([
                static::getMarkDoneBulkAction(),
                DeleteBulkAction::make(),
            ]);
    }

    protected static function getPostponeAction(): Action
    {
        return Action::make('postpone')
            ->icon(Heroicon::OutlinedClock)
            ->modalHeading(fn (Task $record): string => "Postpone \"{$record->title}\"")
            ->fillForm(['days' => 7])
            ->schema([
                TextInput::make('days')
                    ->numeric()
                    ->required()
                    ->minValue(1)
                    ->maxValue(30),
            ])
            ->action(function (Task $record, array $data): void {
                $record->update([
                    'due_on' => ($record->due_on ?? now())->addDays((int) $data['days']),
                ]);

                Notification::make()
                    ->title("Postponed by {$data['days']} days")
                    ->success()
                    ->send();
            });
    }

    protected static function getMarkDoneBulkAction(): BulkAction
    {
        return BulkAction::make('markDone')
            ->label('Mark as done')
            ->icon(Heroicon::OutlinedCheck)
            ->requiresConfirmation()
            ->action(function (Collection $records): void {
                $records->each->update(['status' => 'done']);

                Notification::make()
                    ->title("Marked {$records->count()} tasks as done")
                    ->success()
                    ->send();
            });
    }

    public static function getRelations(): array
    {
        return [
            RelationManagers\CommentsRelationManager::class,
            RelationManagers\SubtasksRelationManager::class,
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => ListTasks::route('/'),
            'create' => CreateTask::route('/create'),
            'edit' => EditTask::route('/{record}/edit'),
        ];
    }
}
PHP

cat > app/Filament/Resources/Tasks/Pages/ListTasks.php <<'PHP'
<?php

namespace App\Filament\Resources\Tasks\Pages;

use App\Filament\Resources\Tasks\TaskResource;
use Filament\Actions\CreateAction;
use __PAGES__\ListRecords;

class ListTasks extends ListRecords
{
    protected static string $resource = TaskResource::class;

    protected function getHeaderActions(): array
    {
        return [
            CreateAction::make(),
        ];
    }
}
PHP

cat > app/Filament/Resources/Tasks/Pages/CreateTask.php <<'PHP'
<?php

namespace App\Filament\Resources\Tasks\Pages;

use App\Filament\Resources\Tasks\TaskResource;
use __PAGES__\CreateRecord;

class CreateTask extends CreateRecord
{
    protected static string $resource = TaskResource::class;
}
PHP

cat > app/Filament/Resources/Tasks/Pages/EditTask.php <<'PHP'
<?php

namespace App\Filament\Resources\Tasks\Pages;

use App\Filament\Resources\Tasks\TaskResource;
use Filament\Actions\DeleteAction;
use __PAGES__\EditRecord;

class EditTask extends EditRecord
{
    protected static string $resource = TaskResource::class;

    protected function getHeaderActions(): array
    {
        return [
            DeleteAction::make(),
        ];
    }
}
PHP

mkdir -p app/Filament/Resources/Tasks/RelationManagers app/Filament/Widgets

cat > app/Filament/Resources/Tasks/RelationManagers/CommentsRelationManager.php <<'PHP'
<?php

namespace App\Filament\Resources\Tasks\RelationManagers;

use Filament\Actions\CreateAction;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Textarea;
use __DRIVER__\Resources\RelationManagers\RelationManager;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;

class CommentsRelationManager extends RelationManager
{
    protected static string $relationship = 'comments';

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                Textarea::make('body')
                    ->required()
                    ->columnSpanFull(),
            ]);
    }

    public function table(Table $table): Table
    {
        return $table
            ->recordTitleAttribute('body')
            ->columns([
                TextColumn::make('body')
                    ->searchable()
                    ->limit(60),
                TextColumn::make('created_at')
                    ->since()
                    ->sortable(),
            ])
            ->headerActions([
                CreateAction::make(),
            ])
            ->recordActions([
                EditAction::make(),
                DeleteAction::make(),
            ]);
    }
}
PHP

cat > app/Filament/Resources/Tasks/RelationManagers/SubtasksRelationManager.php <<'PHP'
<?php

namespace App\Filament\Resources\Tasks\RelationManagers;

use Filament\Actions\CreateAction;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use __DRIVER__\Resources\RelationManagers\RelationManager;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

class SubtasksRelationManager extends RelationManager
{
    protected static string $relationship = 'subtasks';

    protected static string | \BackedEnum | null $icon = Heroicon::OutlinedListBullet;

    public static function getBadge(Model $ownerRecord, string $pageClass): ?string
    {
        return (string) $ownerRecord->subtasks()->where('is_done', false)->count();
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                TextInput::make('title')
                    ->required(),
                Toggle::make('is_done'),
            ]);
    }

    public function table(Table $table): Table
    {
        return $table
            ->recordTitleAttribute('title')
            ->columns([
                TextColumn::make('title')
                    ->searchable(),
                IconColumn::make('is_done')
                    ->boolean(),
            ])
            ->filters([
                SelectFilter::make('is_done')
                    ->label('Status')
                    ->options([
                        '0' => 'Open',
                        '1' => 'Done',
                    ]),
            ])
            ->headerActions([
                CreateAction::make(),
            ])
            ->recordActions([
                EditAction::make(),
                DeleteAction::make(),
            ]);
    }
}
PHP

cat > app/Filament/Widgets/TasksByPriority.php <<'PHP'
<?php

namespace App\Filament\Widgets;

use App\Models\Task;
use __DRIVER__\Widgets\ChartWidget;

class TasksByPriority extends ChartWidget
{
    protected static ?int $sort = 3;

    protected ?string $heading = 'Tasks by priority';

    protected int | string | array $columnSpan = 'full';

    protected ?string $maxHeight = '260px';

    public ?string $filter = 'open';

    protected function getFilters(): ?array
    {
        return [
            'open' => 'Open tasks',
            'all' => 'All tasks',
        ];
    }

    protected function getData(): array
    {
        $query = Task::query()->when($this->filter === 'open', fn ($query) => $query->where('status', '!=', 'done'));

        return [
            'datasets' => [
                [
                    'label' => 'Tasks',
                    'data' => collect(range(1, 5))->map(fn (int $priority): int => (clone $query)->where('priority', $priority)->count())->all(),
                ],
            ],
            'labels' => ['P1', 'P2', 'P3', 'P4', 'P5'],
        ];
    }

    protected function getType(): string
    {
        return 'bar';
    }
}
PHP

cat > app/Filament/Widgets/TasksOverview.php <<'PHP'
<?php

namespace App\Filament\Widgets;

use App\Models\Task;
use __DRIVER__\Widgets\StatsOverviewWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;

class TasksOverview extends StatsOverviewWidget
{
    protected static ?int $sort = 1;

    protected function getStats(): array
    {
        return [
            Stat::make('Open tasks', Task::query()->where('status', '!=', 'done')->count())
                ->description('To do and in progress')
                ->chart([7, 4, 6, 3, 5, Task::query()->where('status', '!=', 'done')->count()])
                ->chartColor('primary'),
            Stat::make('Urgent', Task::query()->where('is_urgent', true)->count())
                ->descriptionColor('danger'),
            Stat::make('Done', Task::query()->where('status', 'done')->count()),
        ];
    }
}
PHP

cat > app/Filament/Widgets/UrgentTasks.php <<'PHP'
<?php

namespace App\Filament\Widgets;

use App\Models\Task;
use __DRIVER__\Widgets\TableWidget;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;

class UrgentTasks extends TableWidget
{
    protected static ?int $sort = 2;

    protected int | string | array $columnSpan = 'full';

    public function table(Table $table): Table
    {
        return $table
            ->query(Task::query()->where('is_urgent', true))
            ->columns([
                TextColumn::make('title')
                    ->searchable(),
                TextColumn::make('due_on')
                    ->date()
                    ->sortable(),
            ])
            ->defaultPaginationPageOption(5);
    }
}
PHP

echo "Writing the kitchen sink resource..."

mkdir -p app/Filament/Resources/Gadgets/Pages public/demo

# Local images, so image columns and entries show without network access.
for colour in 6366f1 f59e0b 10b981; do
    cat > "public/demo/gadget-$colour.svg" <<SVG
<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" fill="#$colour"/><circle cx="40" cy="34" r="16" fill="#fff" fill-opacity=".8"/><rect x="18" y="56" width="44" height="8" rx="4" fill="#fff" fill-opacity=".8"/></svg>
SVG
done

cat > app/Models/Gadget.php <<'PHP'
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class Gadget extends Model
{
    protected $guarded = [];

    public function owner(): MorphTo
    {
        return $this->morphTo();
    }

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'released_on' => 'date',
            'specs' => 'array',
            'settings' => 'array',
            'tags' => 'array',
            'labels' => 'array',
            'related_task_ids' => 'array',
        ];
    }
}
PHP

mkdir -p app/Filament/Tables

cat > app/Filament/Tables/TasksTable.php <<'PHP'
<?php

namespace App\Filament\Tables;

use App\Models\Task;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;

/**
 * The tasks table of the gadget form's table selects.
 */
class TasksTable
{
    public static function configure(Table $table): Table
    {
        return $table
            ->query(Task::query())
            ->columns([
                TextColumn::make('title')->searchable()->sortable(),
                TextColumn::make('status')->badge(),
                TextColumn::make('priority')->sortable(),
            ])
            ->filters([
                SelectFilter::make('status')->options(['todo' => 'To do', 'doing' => 'Doing', 'done' => 'Done']),
            ])
            ->defaultSort('title')
            ->paginated([5, 10]);
    }
}
PHP

cat > database/migrations/2026_01_01_000003_create_gadgets_table.php <<'PHP'
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gadgets', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('category')->default('tools');
            $table->string('color')->nullable();
            $table->unsignedInteger('stock')->default(0);
            $table->decimal('price', 8, 2)->default(0);
            $table->boolean('is_active')->default(true);
            $table->date('released_on')->nullable();
            $table->json('specs')->nullable();
            $table->json('settings')->nullable();
            $table->json('tags')->nullable();
            $table->longText('description')->nullable();
            $table->text('notes')->nullable();
            $table->text('config')->nullable();
            $table->string('photo')->nullable();
            $table->string('manual')->nullable();
            $table->unsignedInteger('sort')->nullable();
            $table->string('code')->nullable();
            $table->nullableMorphs('owner');
            $table->json('labels')->nullable();
            $table->string('avatar')->nullable();
            $table->unsignedBigInteger('featured_task_id')->nullable();
            $table->json('related_task_ids')->nullable();
            $table->timestamps();
        });
    }
};
PHP

cat > app/Filament/Resources/Gadgets/GadgetResource.php <<'PHP'
<?php

namespace App\Filament\Resources\Gadgets;

use App\Filament\Resources\Gadgets\Pages\CreateGadget;
use App\Filament\Resources\Gadgets\Pages\EditGadget;
use App\Filament\Resources\Gadgets\Pages\ListGadgets;
use App\Filament\Resources\Gadgets\Pages\ViewGadget;
use App\Filament\Tables\TasksTable;
use App\Models\Gadget;
use App\Models\Task;
use App\Models\User;
use Filament\Actions\BulkAction;
use Filament\Actions\EditAction;
use Filament\Actions\ViewAction;
use Filament\Forms\Components\CodeEditor;
use Filament\Forms\Components\CodeEditor\Enums\Language;
use Filament\Forms\Components\ColorPicker;
use Filament\Forms\Components\DatePicker;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\MarkdownEditor;
use Filament\Forms\Components\ModalTableSelect;
use Filament\Forms\Components\MorphToSelect;
use Filament\Forms\Components\OneTimeCodeInput;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\RichEditor;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TableSelect;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Inertia\Forms\Components\FileUpload as InertiaFileUpload;
use Filament\Infolists\Components\CodeEntry;
use Filament\Infolists\Components\ColorEntry;
use Filament\Infolists\Components\IconEntry;
use Filament\Infolists\Components\ImageEntry;
use Filament\Infolists\Components\KeyValueEntry;
use Filament\Infolists\Components\RepeatableEntry;
use Filament\Infolists\Components\TextEntry;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Wizard;
use Filament\Schemas\Components\Wizard\Step;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\ColorColumn;
use Filament\Tables\Columns\ColumnGroup;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\SelectColumn;
use Filament\Tables\Columns\Summarizers\Average;
use Filament\Tables\Columns\Summarizers\Sum;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Columns\TextInputColumn;
use Filament\Tables\Columns\ToggleColumn;
use Filament\Tables\Grouping\Group;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Collection;

/**
 * The kitchen sink: display and editable columns, a column group, toggleable columns, summaries and record groups;
 * a view page with every infolist entry; and a form with a searchable select, a date picker, a repeater, a wizard,
 * file uploads in both interfaces (with the image editor) and the three editors.
 */
class GadgetResource extends Resource
{
    protected static ?string $model = Gadget::class;

    protected static string | \BackedEnum | null $navigationIcon = Heroicon::OutlinedSparkles;

    public const CATEGORIES = ['tools' => 'Tools', 'audio' => 'Audio', 'video' => 'Video', 'home' => 'Home'];

    public static function form(Schema $schema): Schema
    {
        // In a `react()` or `vue()` panel, FilePond is the Inertia field's `filepond()`; a Livewire panel always uses FilePond.
        $manual = class_exists(InertiaFileUpload::class) && (filament()->getCurrentPanel()?->usesInertia() ?? false)
            ? InertiaFileUpload::make('manual')->filepond()
            : FileUpload::make('manual');

        return $schema
            ->columns(1)
            ->components([
                Wizard::make([
                    Step::make('Basics')
                        ->icon(Heroicon::OutlinedCube)
                        ->columns(2)
                        ->schema([
                            TextInput::make('name')->required()->maxLength(60),
                            Select::make('category')->options(self::CATEGORIES)->searchable()->native(false)->required(),
                            DatePicker::make('released_on')->native(false),
                            ColorPicker::make('color'),
                            TextInput::make('price')->numeric()->prefix('$')->default(0)->required(),
                            TextInput::make('stock')->numeric()->integer()->minValue(0)->default(0)->required(),
                            Toggle::make('is_active')->default(true),
                            TagsInput::make('tags'),
                        ]),
                    Step::make('Details')
                        ->icon(Heroicon::OutlinedDocumentText)
                        ->schema([
                            Repeater::make('specs')
                                ->schema([
                                    TextInput::make('name')->required(),
                                    TextInput::make('value'),
                                ])
                                ->columns(2)
                                ->defaultItems(1),
                            RichEditor::make('description'),
                            MarkdownEditor::make('notes'),
                            CodeEditor::make('config')->language(Language::Json),
                        ]),
                    Step::make('Media')
                        ->icon(Heroicon::OutlinedPhoto)
                        ->schema([
                            FileUpload::make('photo')
                                ->image()
                                ->imageEditor()
                                ->imageEditorAspectRatioOptions([null, '1:1', '16:9'])
                                ->disk('public')
                                ->directory('gadgets'),
                            $manual
                                ->disk('public')
                                ->directory('manuals'),
                        ]),
                    Step::make('Extras')
                        ->icon(Heroicon::OutlinedPuzzlePiece)
                        ->schema([
                            OneTimeCodeInput::make('code')
                                ->label('Activation code'),
                            MorphToSelect::make('owner')
                                ->types([
                                    MorphToSelect\Type::make(User::class)->titleAttribute('name'),
                                    MorphToSelect\Type::make(Task::class)->titleAttribute('title'),
                                ])
                                ->searchable(),
                            Select::make('labels')
                                ->options(['sale' => 'On sale', 'new' => 'New', 'gift' => 'Gift idea', 'eco' => 'Eco'])
                                ->multiple()
                                ->reorderable(),
                            FileUpload::make('avatar')
                                ->avatar()
                                ->image()
                                ->disk('public')
                                ->directory('avatars'),
                        ]),
                    Step::make('Links')
                        ->icon(Heroicon::OutlinedLink)
                        ->schema([
                            TableSelect::make('featured_task_id')
                                ->label('Featured task')
                                ->tableConfiguration(TasksTable::class),
                            ModalTableSelect::make('related_task_ids')
                                ->label('Related tasks')
                                ->tableConfiguration(TasksTable::class)
                                ->multiple()
                                ->maxItems(5)
                                ->badge()
                                ->getOptionLabelsUsing(fn (array $values): array => Task::query()->whereKey($values)->pluck('title', 'id')->all()),
                        ]),
                ])
                    ->skippable()
                    ->persistStepInQueryString(),
            ]);
    }

    public static function infolist(Schema $schema): Schema
    {
        return $schema
            ->components([
                Section::make('Gadget')
                    ->columns(3)
                    ->schema([
                        TextEntry::make('name')
                            ->weight('bold')
                            ->copyable()
                            ->hint('Copy me')
                            ->helperText('The product name'),
                        TextEntry::make('category')
                            ->badge()
                            ->formatStateUsing(fn (string $state): string => self::CATEGORIES[$state] ?? $state),
                        TextEntry::make('price')->money('usd'),
                        TextEntry::make('tags')->badge()->color('info')->listWithLineBreaks()->limitList(2)->expandableLimitedList(),
                        IconEntry::make('is_active')->boolean(),
                        ColorEntry::make('color')->copyable(),
                        ImageEntry::make('picture')
                            ->state(fn (Gadget $record): string => asset('demo/gadget-' . ['6366f1', 'f59e0b', '10b981'][$record->getKey() % 3] . '.svg'))
                            ->circular()
                            ->imageHeight('4rem'),
                        ImageEntry::make('photo')->disk('public')->placeholder('No photo'),
                        TextEntry::make('released_on')->date()->placeholder('Not released'),
                    ]),
                Section::make('Details')
                    ->columns(2)
                    ->schema([
                        RepeatableEntry::make('specs')
                            ->table([
                                RepeatableEntry\TableColumn::make('Name'),
                                RepeatableEntry\TableColumn::make('Value'),
                            ])
                            ->schema([
                                TextEntry::make('name'),
                                TextEntry::make('value'),
                            ]),
                        KeyValueEntry::make('settings'),
                        TextEntry::make('description')->html()->columnSpanFull(),
                        TextEntry::make('notes')->markdown()->columnSpanFull(),
                        CodeEntry::make('config')->columnSpanFull(),
                    ]),
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                ImageColumn::make('pictures')
                    ->state(fn (Gadget $record): array => array_map(fn (string $colour): string => asset("demo/gadget-{$colour}.svg"), ['6366f1', 'f59e0b', '10b981']))
                    ->circular()
                    ->stacked()
                    ->limit(2)
                    ->limitedRemainingText(),
                TextColumn::make('name')
                    ->searchable()
                    ->sortable()
                    ->description(fn (Gadget $record): string => "Released {$record->released_on?->toFormattedDateString()}")
                    ->weight('medium'),
                ColorColumn::make('color')->copyable(),
                ColumnGroup::make('Inventory', [
                    TextInputColumn::make('stock')
                        ->rules(['required', 'integer', 'min:0', 'max:999'])
                        ->summarize(Sum::make()->label('Total stock')),
                    TextColumn::make('price')
                        ->money('usd')
                        ->sortable()
                        ->summarize(Average::make()->label('Average')->money('usd')),
                ]),
                SelectColumn::make('category')->options(self::CATEGORIES)->searchableOptions(),
                ToggleColumn::make('is_active')->label('Active'),
                TextColumn::make('tags')->badge()->toggleable(isToggledHiddenByDefault: true),
            ])
            ->groups([
                Group::make('category')
                    ->getTitleFromRecordUsing(fn (Gadget $record): string => self::CATEGORIES[$record->category] ?? $record->category)
                    ->collapsible(),
            ])
            ->defaultGroup('category')
            // Reordered through the resource's reorder route (`POST gadgets/reorder`).
            ->reorderable('sort')
            ->recordActions([
                ViewAction::make(),
                EditAction::make(),
            ])
            ->toolbarActions([
                BulkAction::make('activate')
                    ->icon(Heroicon::OutlinedCheckCircle)
                    ->action(fn (Collection $records) => $records->each->update(['is_active' => true])),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => ListGadgets::route('/'),
            'create' => CreateGadget::route('/create'),
            'view' => ViewGadget::route('/{record}'),
            'edit' => EditGadget::route('/{record}/edit'),
        ];
    }
}
PHP

for page in ListGadgets:ListRecords CreateGadget:CreateRecord ViewGadget:ViewRecord EditGadget:EditRecord; do
    name="${page%%:*}"
    base="${page##*:}"
    cat > "app/Filament/Resources/Gadgets/Pages/${name}.php" <<PHP
<?php

namespace App\Filament\Resources\Gadgets\Pages;

use App\Filament\Resources\Gadgets\GadgetResource;
use __PAGES__\\${base};

class ${name} extends ${base}
{
    protected static string \$resource = GadgetResource::class;
}
PHP
done

mkdir -p app/Filament/Pages

# Gadgets as cards: a table with a columns layout in a content grid, a collapsible panel, and records reordered by
# dragging (`reorderable('sort')`).
cat > app/Filament/Pages/GadgetCards.php <<'PHP'
<?php

namespace App\Filament\Pages;

use App\Models\Gadget;
use __DRIVER__\Pages\Page;
use Filament\Schemas\Components\EmbeddedTable;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\ColorColumn;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\ImageColumn;
use Filament\Tables\Columns\Layout\Grid;
use Filament\Tables\Columns\Layout\Panel;
use Filament\Tables\Columns\Layout\Split;
use Filament\Tables\Columns\Layout\Stack;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Concerns\InteractsWithTable;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\Table;

class GadgetCards extends Page implements HasTable
{
    use InteractsWithTable;

    protected static string | \BackedEnum | null $navigationIcon = Heroicon::OutlinedSquares2x2;

    protected static ?string $title = 'Gadget cards';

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
            ->query(Gadget::query())
            ->defaultSort('sort')
            ->reorderable('sort')
            ->columns([
                Split::make([
                    ImageColumn::make('picture')
                        ->state(fn (Gadget $record): string => asset('demo/gadget-' . ['6366f1', 'f59e0b', '10b981'][$record->getKey() % 3] . '.svg'))
                        ->circular()
                        ->grow(false),
                    Stack::make([
                        TextColumn::make('name')->weight('bold')->searchable()->sortable(),
                        TextColumn::make('price')->money('usd')->sortable(),
                    ])->space(1),
                    IconColumn::make('is_active')->boolean()->grow(false),
                ]),
                Panel::make([
                    Grid::make(2)
                        ->schema([
                            TextColumn::make('category')->badge(),
                            ColorColumn::make('color'),
                            TextColumn::make('stock')->prefix('Stock: '),
                            TextColumn::make('released_on')->date(),
                        ]),
                ])->collapsible(),
            ])
            ->contentGrid([
                'md' => 2,
                'xl' => 3,
            ])
            ->paginated([12, 24]);
    }
}
PHP

cat > database/seeders/DemoSeeder.php <<'PHP'
<?php

namespace Database\Seeders;

use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DemoSeeder extends Seeder
{
    public function run(): void
    {
        $user = User::query()->updateOrCreate(
            ['email' => 'demo@example.com'],
            ['name' => 'Demo User', 'password' => Hash::make('password')],
        );

        if (! $user->notifications()->exists()) {
            \Filament\Notifications\Notification::make()
                ->title('Welcome to the demo')
                ->body('Search tasks with Ctrl+K or Cmd+K.')
                ->success()
                ->sendToDatabase($user);
        }

        if (! \App\Models\Gadget::query()->exists()) {
            $categories = ['tools', 'audio', 'video', 'home'];
            $colours = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#0ea5e9'];

            foreach (['Pocket drill', 'Studio monitor', 'Action camera', 'Smart lamp', 'Laser level', 'Noise cancelling headphones', 'Projector', 'Robot vacuum', 'Torque wrench', 'Turntable'] as $index => $name) {
                \App\Models\Gadget::query()->create([
                    'name' => $name,
                    'category' => $categories[$index % 4],
                    'color' => $colours[$index % 5],
                    'stock' => ($index * 7) % 40,
                    'price' => 19.5 + ($index * 12.25),
                    'is_active' => $index % 3 !== 0,
                    'released_on' => now()->subMonths($index)->toDateString(),
                    'specs' => [['name' => 'Weight', 'value' => (200 + $index * 10) . ' g'], ['name' => 'Warranty', 'value' => '2 years']],
                    'settings' => ['voltage' => '230 V', 'plug' => 'Type C'],
                    'tags' => ['new', 'popular', 'eco'],
                    'description' => '<p>A <strong>handy</strong> gadget for every day.</p>',
                    'notes' => "## Notes\n\n- Keep dry\n- Charge before use",
                    'config' => json_encode(['mode' => 'auto', 'level' => $index], JSON_PRETTY_PRINT),
                    'sort' => $index + 1,
                    'labels' => ['new', 'eco'],
                ]);
            }
        }

        if (Task::query()->exists()) {
            return;
        }

        $statuses = ['todo', 'doing', 'done'];
        $verbs = ['Write', 'Review', 'Plan', 'Fix', 'Ship', 'Test'];
        $subjects = ['the release notes', 'the login page', 'the invoice export', 'the onboarding email', 'the search index', 'the backup job'];

        foreach (range(1, 32) as $number) {
            $task = Task::query()->create([
                'title' => $verbs[$number % 6] . ' ' . $subjects[intdiv($number, 6) % 6] . " #{$number}",
                'status' => $statuses[$number % 3],
                'priority' => ($number % 5) + 1,
                'is_urgent' => $number % 4 === 0,
                'due_on' => now()->addDays($number)->toDateString(),
            ]);

            $task->comments()->create(['body' => "First comment on task #{$number}"]);
            $task->subtasks()->create(['title' => "Draft task #{$number}", 'is_done' => true]);
            $task->subtasks()->create(['title' => "Finish task #{$number}"]);
        }
    }
}
PHP

# Livewire-only installs serve the panel with Livewire; the others with React, or Vue with `--vue`.
if [ "$DRIVERS" = livewire ]; then FRONTEND=livewire; else FRONTEND="$INERTIA_FRONTEND"; fi
sed -i.bak "s/->__FRONTEND__()/->${FRONTEND}()/" app/Providers/Filament/DemoPanelProvider.php && rm -f app/Providers/Filament/DemoPanelProvider.php.bak

# A page class belongs to one driver: a `->react()` or `->vue()` panel's pages extend the `Filament\Inertia\…` classes, a Livewire
# panel's the `Filament\…` ones (the Livewire driver's classes, under the names applications already use).
if [ "$FRONTEND" != livewire ]; then PAGES='Filament\\Inertia\\Resources\\Pages'; else PAGES='Filament\\Resources\\Pages'; fi
sed -i.bak "s/^use __PAGES__\\\\/use ${PAGES}\\\\/" app/Filament/Resources/Tasks/Pages/*.php app/Filament/Resources/Gadgets/Pages/*.php && rm -f app/Filament/Resources/Tasks/Pages/*.bak app/Filament/Resources/Gadgets/Pages/*.bak
if [ "$FRONTEND" != livewire ]; then DRIVER='Filament\\Inertia'; else DRIVER='Filament'; fi
sed -i.bak "s/^use __DRIVER__\\\\/use ${DRIVER}\\\\/" app/Filament/Resources/Tasks/RelationManagers/*.php app/Filament/Widgets/*.php app/Filament/Pages/*.php && rm -f app/Filament/Resources/Tasks/RelationManagers/*.bak app/Filament/Widgets/*.bak app/Filament/Pages/*.bak

if ! grep -q 'DemoPanelProvider' bootstrap/providers.php; then
    sed -i.bak 's|^];|    App\\Providers\\Filament\\DemoPanelProvider::class,\n];|' bootstrap/providers.php && rm -f bootstrap/providers.php.bak
fi

# Outside the `local` environment, Filament only lets users that implement `FilamentUser` into a panel.
php -r '
$path = "app/Models/User.php";
$code = file_get_contents($path);
if (! str_contains($code, "FilamentUser")) {
    $code = preg_replace("/^class User extends Authenticatable$/m", "class User extends Authenticatable implements \\Filament\\Models\\Contracts\\FilamentUser", $code, 1);
    $code = preg_replace("/\\}\\s*$/", "\n    public function canAccessPanel(\\Filament\\Panel \$panel): bool\n    {\n        return true;\n    }\n}\n", $code, 1);
    file_put_contents($path, $code);
}
'

touch database/database.sqlite

composer dump-autoload --no-interaction

if ! grep -q '^APP_KEY=base64' .env; then
    php artisan key:generate --no-interaction
fi

if ! ls database/migrations/*_create_notifications_table.php >/dev/null 2>&1; then
    php artisan make:notifications-table --no-interaction
fi

php artisan migrate --force --no-interaction
php artisan db:seed --class=DemoSeeder --force --no-interaction
php artisan storage:link --no-interaction > /dev/null 2>&1 || true
php artisan filament:assets --no-interaction
php artisan optimize:clear --no-interaction > /dev/null

if [ -d vendor/livewire ]; then LIVEWIRE="installed"; else LIVEWIRE="not installed"; fi
if [ -d vendor/inertiajs ]; then INERTIA="installed"; else INERTIA="not installed"; fi

cat <<EOF

The demo application is ready in $DIRECTORY (Livewire $LIVEWIRE, Inertia $INERTIA, panel served with ${FRONTEND}).

    cd "$DIRECTORY" && php artisan serve

Then open http://127.0.0.1:8000/admin and sign in with:

    Email:    demo@example.com
    Password: password
EOF
