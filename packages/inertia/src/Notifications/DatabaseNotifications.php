<?php

namespace Filament\Inertia\Notifications;

use Filament\Facades\Filament;
use Filament\Notifications\Concerns\QueriesDatabaseNotifications;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Database\Eloquent\Model;

/**
 * The database notifications of the panel's user, for the Inertia driver's `database-notifications` endpoint and
 * layout. The Livewire driver's counterpart is the `Filament\Livewire\DatabaseNotifications` component.
 */
class DatabaseNotifications
{
    use QueriesDatabaseNotifications;

    public static bool $isPaginated = true;

    public static ?string $pollingInterval = '30s';

    public static ?string $authGuard = null;

    public function getUser(): Model | Authenticatable | null
    {
        return Filament::auth()->user();
    }

    public function getPollingInterval(): ?string
    {
        return Filament::getDatabaseNotificationsPollingInterval();
    }
}
