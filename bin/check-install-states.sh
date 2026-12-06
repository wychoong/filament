#!/usr/bin/env bash
#
# Proves the three install states of the front-end drivers with real Composer installs from this checkout's
# packages, each in a fresh Laravel application built by `bin/setup-inertia-demo.sh`:
#
#   inertia   `filament/filament` + `filament/inertia`: no `livewire/livewire` in `vendor`, and a `->react()`
#             panel serves login, list, create, edit, delete and file uploads (shared and Inertia upload
#             fields) without loading a `Livewire\` class.
#   livewire  `filament/filament` + `filament/livewire`: no `inertiajs/inertia-laravel` in `vendor`, and the
#             panel's pages are served by Livewire.
#   both      all three: a Livewire panel and a `->react()` panel side by side.
#
#   bin/check-install-states.sh [inertia|livewire|both ...] [--directory=DIR] [--keep]
#
# The applications are deleted after they pass, unless `--keep` is given.
#
# Each state is checked with HTTP-level feature tests run inside its application (`php artisan test`).
# Extra Composer flags can be given in `DEMO_COMPOSER_FLAGS`, as for the demo script.

set -euo pipefail

REPOSITORY="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIRECTORY="${TMPDIR:-/tmp}/filament-install-states"
STATES=()
KEEP=0

for argument in "$@"; do
    case "$argument" in
        --directory=*) DIRECTORY="${argument#--directory=}" ;;
        --keep) KEEP=1 ;;
        inertia|livewire|both) STATES+=("$argument") ;;
        *) echo "Unknown argument: $argument" >&2; exit 1 ;;
    esac
done

if [ "${#STATES[@]}" = 0 ]; then
    STATES=(inertia livewire both)
fi

mkdir -p "$DIRECTORY"

fail() {
    echo "FAIL [$1]: $2" >&2
    exit 1
}

check_state() {
    local state="$1"
    local app="$DIRECTORY/$state"
    local flags=()

    case "$state" in
        inertia) flags=(--without-livewire) ;;
        livewire) flags=(--without-inertia) ;;
    esac

    echo "==> [$state] Installing into $app"
    "$REPOSITORY/bin/setup-inertia-demo.sh" "${flags[@]}" "$app" > "$DIRECTORY/$state.log" 2>&1 \
        || { tail -40 "$DIRECTORY/$state.log" >&2; fail "$state" "the installation failed (log: $DIRECTORY/$state.log)"; }

    cd "$app"

    # Installs from source (`--prefer-source`) keep each package's Git history, which can take gigabytes.
    find vendor -mindepth 2 -maxdepth 3 -name .git -type d -prune -exec rm -rf {} +

    case "$state" in
        inertia)
            [ ! -e vendor/livewire ] || fail "$state" "vendor/livewire exists"
            [ -d vendor/inertiajs/inertia-laravel ] || fail "$state" "vendor/inertiajs/inertia-laravel is missing"
            ;;
        livewire)
            [ ! -e vendor/inertiajs ] || fail "$state" "vendor/inertiajs exists"
            [ -d vendor/livewire/livewire ] || fail "$state" "vendor/livewire/livewire is missing"
            ;;
        both)
            [ -d vendor/livewire/livewire ] || fail "$state" "vendor/livewire/livewire is missing"
            [ -d vendor/inertiajs/inertia-laravel ] || fail "$state" "vendor/inertiajs/inertia-laravel is missing"
            write_classic_panel
            ;;
    esac

    echo "    vendor/livewire: $([ -d vendor/livewire ] && echo present || echo absent), vendor/inertiajs: $([ -d vendor/inertiajs ] && echo present || echo absent)"

    write_test "$state"

    php artisan test --filter=FilamentInstallStateTest \
        || fail "$state" "the feature tests failed"

    echo "==> [$state] OK"
    cd "$REPOSITORY"

    if [ "$KEEP" = 0 ]; then
        rm -rf "$app"
    fi
}

# A second panel, served by Livewire, next to the demo's `->react()` panel.
write_classic_panel() {
    cat > app/Providers/Filament/ClassicPanelProvider.php <<'PHP'
<?php

namespace App\Providers\Filament;

use App\Filament\Resources\Tasks\ClassicTaskResource;
use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\AuthenticateSession;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Panel;
use Filament\PanelProvider;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\View\Middleware\ShareErrorsFromSession;

class ClassicPanelProvider extends PanelProvider
{
    public function panel(Panel $panel): Panel
    {
        return $panel
            ->id('classic')
            ->path('classic')
            ->login()
            ->resources([
                ClassicTaskResource::class,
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

    # A page class belongs to one driver, so the Livewire panel gets the same resource with Livewire pages: the
    # schema and table are shared, only `getPages()` differs.
    mkdir -p app/Filament/Resources/Tasks/Pages/Classic

    cat > app/Filament/Resources/Tasks/ClassicTaskResource.php <<'PHP'
<?php

namespace App\Filament\Resources\Tasks;

use App\Filament\Resources\Tasks\Pages\Classic;

class ClassicTaskResource extends TaskResource
{
    protected static ?string $slug = 'tasks';

    // The demo's relation manager extends the Inertia class, so this Livewire panel leaves it out.
    public static function getRelations(): array
    {
        return [];
    }

    public static function getPages(): array
    {
        return [
            'index' => Classic\ListTasks::route('/'),
            'create' => Classic\CreateTask::route('/create'),
            'edit' => Classic\EditTask::route('/{record}/edit'),
        ];
    }
}
PHP

    for page in ListTasks:ListRecords CreateTask:CreateRecord EditTask:EditRecord; do
        cat > "app/Filament/Resources/Tasks/Pages/Classic/${page%%:*}.php" <<PHP
<?php

namespace App\Filament\Resources\Tasks\Pages\Classic;

use App\Filament\Resources\Tasks\ClassicTaskResource;
use Filament\Resources\Pages\\${page##*:};

class ${page%%:*} extends ${page##*:}
{
    protected static string \$resource = ClassicTaskResource::class;
}
PHP
    done

    if ! grep -q 'ClassicPanelProvider' bootstrap/providers.php; then
        sed -i.bak 's|^];|    App\\Providers\\Filament\\ClassicPanelProvider::class,\n];|' bootstrap/providers.php && rm -f bootstrap/providers.php.bak
    fi
}

write_test() {
    mkdir -p tests/Feature

    cat > tests/Feature/FilamentInstallStateTest.php <<'PHP'
<?php

namespace Tests\Feature;

use App\Models\Gadget;
use App\Models\Task;
use App\Models\User;
use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class FilamentInstallStateTest extends TestCase
{
    use RefreshDatabase;

    protected const INERTIA = ['X-Inertia' => 'true', 'X-Requested-With' => 'XMLHttpRequest'];

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(DemoSeeder::class);
    }

    public function test_the_install_state(): void
    {
        match (getenv('FILAMENT_INSTALL_STATE')) {
            'inertia' => $this->assertReactPanelWorks(withoutLivewire: true),
            'livewire' => $this->assertLivewirePanelWorks('admin'),
            'both' => $this->assertBothPanelsWork(),
        };
    }

    protected function assertBothPanelsWork(): void
    {
        $this->assertReactPanelWorks(withoutLivewire: false);

        $this->assertLivewirePanelWorks('classic');
    }

    protected function assertLivewirePanelWorks(string $panel): void
    {
        if (! auth()->check()) {
            $this->get("/{$panel}/login")
                ->assertOk()
                ->assertSee('wire:snapshot', escape: false);
        }

        $this->actingAs(User::query()->firstWhere('email', 'demo@example.com'));

        $this->get("/{$panel}/tasks")
            ->assertOk()
            ->assertSee('wire:snapshot', escape: false)
            ->assertSee('Review the release notes #1');

        if (getenv('FILAMENT_INSTALL_STATE') === 'livewire') {
            $this->assertFalse(class_exists('Inertia\\Inertia'));
        }

        echo "\n    {$panel}: Livewire panel served the login page and the task list";
    }

    protected function assertReactPanelWorks(bool $withoutLivewire): void
    {
        $this->get('/admin/tasks')->assertRedirect('/admin/login');

        $this->get('/admin/login', self::INERTIA)
            ->assertOk()
            ->assertJsonPath('component', 'filament-panels::pages.simple');

        $this->post('/admin/login', [
            '_method_name' => 'authenticate',
            '_state' => ['data' => ['email' => 'demo@example.com', 'password' => 'password']],
        ], [...self::INERTIA, 'X-Filament-Endpoint' => 'submit'])
            ->assertRedirect();

        $this->assertAuthenticated();

        $list = $this->get('/admin/tasks', self::INERTIA)->assertOk();
        $this->assertCount(10, $list->json('props.table.records'));
        $this->assertSame('Showing 1 to 10 of 32 results', $list->json('props.table.pagination.overview'));

        $search = $this->get('/admin/tasks?search=login&sort=priority:desc&filters[status][value]=done', self::INERTIA)->assertOk();
        $this->assertNotEmpty($search->json('props.table.records'));

        $created = $this->post('/admin/tasks/create', [
            '_method_name' => 'create',
            '_state' => ['data' => ['title' => 'Checked task', 'status' => 'todo', 'priority' => 2, 'is_urgent' => false]],
        ], [...self::INERTIA, 'X-Filament-Endpoint' => 'submit']);

        $task = Task::query()->firstWhere('title', 'Checked task');
        $this->assertNotNull($task);
        $created->assertRedirect("/admin/tasks/{$task->getKey()}/edit");

        $this->post("/admin/tasks/{$task->getKey()}/edit", [
            '_method_name' => 'save',
            '_state' => ['data' => ['title' => 'Edited task', 'status' => 'doing', 'priority' => 4, 'is_urgent' => false]],
        ], [...self::INERTIA, 'X-Filament-Endpoint' => 'submit'])
            ->assertOk()
            // The "Created" notification is still there, as the redirect after creating was not followed.
            ->assertJsonFragment(['title' => ['html' => 'Saved']]);
        $this->assertSame('Edited task', $task->refresh()->title);

        $this->get("/admin/tasks/{$task->getKey()}/edit?_action=" . urlencode(json_encode(['name' => 'delete'])), [
            ...self::INERTIA,
            'X-Filament-Endpoint' => 'action',
            'X-Inertia-Partial-Component' => 'filament-panels::pages.page',
            'X-Inertia-Partial-Data' => 'actions,filament,errors',
        ])
            ->assertOk()
            ->assertJsonPath('props.actions.modals.0.name', 'delete');
        $this->assertNotNull($task->fresh());

        $this->post("/admin/tasks/{$task->getKey()}/edit", [
            '_state' => [],
            '_action' => ['name' => 'delete'],
        ], [...self::INERTIA, 'X-Filament-Endpoint' => 'action'])
            ->assertRedirect('/admin/tasks');
        $this->assertNull($task->fresh());

        $this->assertUploadsWork();

        $livewireClasses = array_values(array_filter(get_declared_classes(), fn (string $class): bool => str_starts_with($class, 'Livewire\\')));

        if ($withoutLivewire) {
            $this->assertSame([], $livewireClasses);
            $this->assertFalse(class_exists('Livewire\\Component'));
        }

        echo "\n    admin: React panel signed in, listed, searched, created, edited and deleted; Livewire classes loaded: " . count($livewireClasses);
    }

    /**
     * Uploads a file to the gadget form's `photo` (the shared `FileUpload`, whose upload methods keep Livewire's
     * signatures) and `manual` (the Inertia driver's field with `filepond()`, which widens them), then creates the
     * gadget and checks both files were stored.
     */
    protected function assertUploadsWork(): void
    {
        Storage::fake('public');

        $create = $this->get('/admin/gadgets/create', self::INERTIA)->assertOk();
        $content = $create->json('props.page.content');

        $upload = function (string $statePath, UploadedFile $file) use ($content): string {
            $key = $this->findComponentKey($content, $statePath);
            $this->assertNotNull($key, "No component with the state path [{$statePath}].");

            return $this->post('/admin/gadgets/create', [
                '_component' => $key,
                '_state' => json_encode(['data' => []]),
                'file' => $file,
            ], ['X-Filament-Endpoint' => 'upload', 'Accept' => 'application/json'])
                ->assertOk()
                ->json('reference');
        };

        $photo = $upload('data.photo', UploadedFile::fake()->image('photo.png', 20, 20));
        $manual = $upload('data.manual', UploadedFile::fake()->createWithContent('manual.txt', 'Read me'));

        $this->post('/admin/gadgets/create', [
            '_method_name' => 'create',
            '_state' => ['data' => [
                'name' => 'Uploaded gadget',
                'category' => 'tools',
                'price' => 10,
                'stock' => 1,
                'is_active' => true,
                'specs' => [],
                'photo' => ['a' => $photo],
                'manual' => ['b' => $manual],
            ]],
        ], [...self::INERTIA, 'X-Filament-Endpoint' => 'submit'])
            ->assertRedirect();

        $gadget = Gadget::query()->firstWhere('name', 'Uploaded gadget');
        $this->assertNotNull($gadget);
        $this->assertStringStartsWith('gadgets/', $gadget->photo);
        $this->assertStringStartsWith('manuals/', $gadget->manual);
        Storage::disk('public')->assertExists([$gadget->photo, $gadget->manual]);

        echo "\n    admin: uploaded and saved a file in the shared upload field and in the Inertia field (FilePond)";
    }

    /**
     * @param  array<mixed>  $node
     */
    protected function findComponentKey(array $node, string $statePath): ?string
    {
        if ((($node['statePath'] ?? null) === $statePath) && filled($node['key'] ?? null)) {
            return $node['key'];
        }

        foreach ($node as $child) {
            if (is_array($child) && filled($key = $this->findComponentKey($child, $statePath))) {
                return $key;
            }
        }

        return null;
    }
}
PHP

    # The state is read by the test, so the same file serves every state.
    grep -q 'FILAMENT_INSTALL_STATE' phpunit.xml || sed -i.bak "s|<env name=\"APP_ENV\" value=\"testing\"/>|<env name=\"APP_ENV\" value=\"testing\"/>\n        <env name=\"FILAMENT_INSTALL_STATE\" value=\"$1\"/>|" phpunit.xml
    sed -i.bak "s|<env name=\"FILAMENT_INSTALL_STATE\" value=\"[a-z]*\"/>|<env name=\"FILAMENT_INSTALL_STATE\" value=\"$1\"/>|" phpunit.xml && rm -f phpunit.xml.bak
}

for state in "${STATES[@]}"; do
    check_state "$state"
done

echo "All install states passed: ${STATES[*]}"
