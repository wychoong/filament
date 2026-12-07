<?php

namespace Filament\Inertia\Serializers;

use Filament\Enums\DatabaseNotificationsPosition;
use Filament\Inertia\Notifications\DatabaseNotifications;
use Filament\Notifications\View\NotificationsIconAlias;
use Filament\Panel;
use Filament\Support\Frontend\Frontend;
use Filament\Support\Frontend\IconRegistry;
use Filament\Support\Icons\Heroicon;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Support\View\Components\BadgeComponent;
use Filament\View\PanelsIconAlias;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Number;

/**
 * The panel's database notifications as data: the layout's trigger and labels, and the `database-notifications`
 * endpoint's answers (the unread count, or the list after an operation).
 */
class DatabaseNotificationsSerializer
{
    public const OPERATIONS = ['markAsRead', 'markAsUnread', 'remove', 'markAllAsRead', 'clear'];

    public function __construct(
        protected DatabaseNotifications $notifications,
    ) {}

    /**
     * @return array<string, mixed> | null
     */
    public function serialize(Panel $panel): ?array
    {
        if (! $panel->hasDatabaseNotifications()) {
            return null;
        }

        $isInSidebar = $panel->getDatabaseNotificationsPosition() === DatabaseNotificationsPosition::Sidebar;

        return [
            'position' => $isInSidebar ? 'sidebar' : 'topbar',
            'pollingInterval' => static::getIntervalInMilliseconds($this->notifications->getPollingInterval()),
            ...$this->summarize(),
            // The sidebar's trigger is a row with a label (`sidebar.database-notifications-trigger`), the top bar's an
            // icon button with the count in its corner (`topbar.database-notifications-trigger`).
            'label' => __('filament-panels::layout.actions.open_database_notifications.label'),
            'triggerBadgeClass' => (new FilamentComponentAttributeBag)->color(BadgeComponent::class, 'primary')->class(['fi-badge', $isInSidebar ? 'fi-size-md' : 'fi-size-xs'])->get('class'),
            'unreadBadgeClass' => (new FilamentComponentAttributeBag)->color(BadgeComponent::class, 'primary')->class(['fi-badge fi-size-xs'])->get('class'),
            'heading' => __('filament-notifications::database.modal.heading'),
            'unreadLabel' => __('filament-notifications::database.modal.unread_label'),
            'closeLabel' => __('filament::components/modal.actions.close.label'),
            'loadingLabel' => __('filament::loading.label'),
            'markAllAsReadLabel' => __('filament-notifications::database.modal.actions.mark_all_as_read.label'),
            'clearLabel' => __('filament-notifications::database.modal.actions.clear.label'),
            'emptyHeading' => __('filament-notifications::database.modal.empty.heading'),
            'emptyDescription' => __('filament-notifications::database.modal.empty.description'),
            'icons' => [
                'trigger' => Frontend::icon(Heroicon::OutlinedBell, $isInSidebar ? PanelsIconAlias::SIDEBAR_OPEN_DATABASE_NOTIFICATIONS_BUTTON : PanelsIconAlias::TOPBAR_OPEN_DATABASE_NOTIFICATIONS_BUTTON),
                'empty' => Frontend::icon(Heroicon::OutlinedBellSlash, NotificationsIconAlias::DATABASE_MODAL_EMPTY_STATE),
                'close' => Frontend::icon(Heroicon::OutlinedXMark),
            ],
        ];
    }

    /**
     * @return array{unreadCount: int, triggerLabel: string}
     */
    public function summarize(): array
    {
        $count = $this->notifications->getUnreadNotificationsCount();

        return [
            'unreadCount' => $count,
            'triggerLabel' => $count
                ? trans_choice('filament-panels::layout.actions.open_database_notifications.label_with_unread_count', $count, ['count' => Number::format($count, locale: app()->getLocale())])
                : __('filament-panels::layout.actions.open_database_notifications.label'),
        ];
    }

    /**
     * Answers a request to the `database-notifications` endpoint: a `POST` runs one operation on the user's own
     * notifications first (identified by UUID within the user's notifications query, so another user's cannot be
     * reached), and the answer is the list, or only the unread count for `?_summary`.
     *
     * @return array<string, mixed>
     */
    public function respond(Request $request): array
    {
        if ($request->isMethod('POST')) {
            $operation = $request->input('operation');

            abort_unless(in_array($operation, static::OPERATIONS, strict: true), 400, 'Unknown database notifications operation.');

            $id = $request->input('id');

            abort_if(in_array($operation, ['markAsRead', 'markAsUnread', 'remove'], strict: true) && (! is_string($id)), 400, 'A notification id is required.');

            match ($operation) {
                'markAsRead' => $this->notifications->markDatabaseNotificationAsRead($id),
                'markAsUnread' => $this->notifications->markDatabaseNotificationAsUnread($id),
                'remove' => $this->notifications->deleteDatabaseNotification($id),
                'markAllAsRead' => $this->notifications->markAllDatabaseNotificationsAsRead(),
                'clear' => $this->notifications->deleteAllDatabaseNotifications(),
                default => null,
            };
        } elseif ($request->boolean('_summary')) {
            return $this->summarize();
        }

        $notifications = collect($this->notifications->getNotifications()->items())
            ->map(fn (DatabaseNotification $notification): array => [
                ...$this->notifications->getNotification($notification)->inline()->toFrontendArray(),
                'isUnread' => $notification->unread(),
            ])
            ->values()
            ->all();

        return [
            ...$this->summarize(),
            'notifications' => $notifications,
            'icons' => app(IconRegistry::class)->all(),
        ];
    }

    public static function getIntervalInMilliseconds(?string $interval): ?int
    {
        if (blank($interval) || (! preg_match('/^(\d+(?:\.\d+)?)\s*(ms|s)?$/', trim($interval), $matches))) {
            return null;
        }

        $milliseconds = (int) round(((float) $matches[1]) * ((($matches[2] ?? 'ms') === 's') ? 1000 : 1));

        return ($milliseconds > 0) ? $milliseconds : null;
    }
}
