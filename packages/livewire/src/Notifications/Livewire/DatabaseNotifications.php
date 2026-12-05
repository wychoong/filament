<?php

namespace Filament\Livewire\Notifications\Livewire;

use Filament\Actions\Action;
use Filament\Actions\Concerns\InteractsWithActions;
use Filament\Actions\Contracts\HasActions;
use Filament\Notifications\Concerns\QueriesDatabaseNotifications;
use Filament\Schemas\Concerns\InteractsWithSchemas;
use Filament\Schemas\Concerns\RestrictsFileUploadsToSchemaComponents;
use Filament\Schemas\Contracts\HasSchemas;
use Filament\Support\Components\Attributes\Exposed;
use Filament\Support\Components\Attributes\Unexposed;
use Illuminate\Contracts\View\View;
use Livewire\Attributes\On;
use Livewire\Component;
use Livewire\WithPagination;

/**
 * The Livewire driver's database notifications component. What it does with the user's notifications is in
 * `Filament\Notifications\Concerns\QueriesDatabaseNotifications`, shared with the Inertia driver.
 */
class DatabaseNotifications extends Component implements HasActions, HasSchemas
{
    use InteractsWithActions;
    use InteractsWithSchemas;
    use QueriesDatabaseNotifications;
    use RestrictsFileUploadsToSchemaComponents;
    use WithPagination;

    public static bool $isPaginated = true;

    public static ?string $trigger = null;

    public static ?string $pollingInterval = '30s';

    public static ?string $authGuard = null;

    public bool $isOpen = false;

    #[Exposed]
    #[On('databaseNotificationsSent')]
    public function refresh(): void {}

    #[Exposed]
    #[On('notificationClosed')]
    public function removeNotification(string $id): void
    {
        $this->deleteDatabaseNotification($id);
    }

    /**
     * @param  array<string>  $ids
     */
    #[Exposed]
    #[On('notificationsClosed')]
    public function removeNotifications(array $ids): void
    {
        foreach ($ids as $id) {
            $this->removeNotification($id);
        }
    }

    #[Exposed]
    #[On('markedNotificationAsRead')]
    public function markNotificationAsRead(string $id): void
    {
        $this->markDatabaseNotificationAsRead($id);
    }

    #[Exposed]
    #[On('markedNotificationAsUnread')]
    public function markNotificationAsUnread(string $id): void
    {
        $this->markDatabaseNotificationAsUnread($id);
    }

    #[Exposed]
    public function clearNotifications(): void
    {
        $this->deleteAllDatabaseNotifications();
    }

    #[Exposed]
    public function markAllNotificationsAsRead(): void
    {
        $this->markAllDatabaseNotificationsAsRead();
    }

    /**
     * @internal Never call or override this method. It is not part of the public API and may change in minor and patch releases.
     */
    #[Unexposed]
    public function getTrigger(): ?View
    {
        $viewPath = static::$trigger;

        if (blank($viewPath)) {
            return null;
        }

        return view($viewPath);
    }

    #[Unexposed]
    public function markAllNotificationsAsReadAction(): Action
    {
        return Action::make('markAllNotificationsAsRead')
            ->link()
            ->label(__('filament-notifications::database.modal.actions.mark_all_as_read.label'))
            ->action('markAllNotificationsAsRead');
    }

    #[Unexposed]
    public function clearNotificationsAction(): Action
    {
        return Action::make('clearNotifications')
            ->link()
            ->color('danger')
            ->label(__('filament-notifications::database.modal.actions.clear.label'))
            ->action('clearNotifications')
            ->close();
    }

    #[Unexposed]
    public static function trigger(?string $trigger): void
    {
        static::$trigger = $trigger;
    }

    #[Unexposed]
    public static function pollingInterval(?string $interval): void
    {
        static::$pollingInterval = $interval;
    }

    #[Unexposed]
    public static function authGuard(?string $guard): void
    {
        static::$authGuard = $guard;
    }

    /**
     * @return array<string>
     */
    #[Unexposed]
    public function queryStringHandlesPagination(): array
    {
        return [];
    }

    #[Unexposed]
    public function render(): View
    {
        return view('filament-notifications::database-notifications');
    }

    #[Unexposed]
    public function placeholder(): View | string
    {
        return view('filament-notifications::database-notifications-placeholder', [
            'trigger' => $this->getTrigger()?->with(['unreadNotificationsCount' => $this->getUnreadNotificationsCount()]),
        ]);
    }
}

// Defines the older name of this class (`Filament\Notifications\Livewire\DatabaseNotifications`), which applications use.
class_exists(\Filament\Notifications\Livewire\DatabaseNotifications::class);
