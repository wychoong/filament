<?php

namespace Filament\Inertia\Serializers;

use Filament\Facades\Filament;
use Filament\Notifications\Notification;
use Filament\Notifications\NotificationMailbox;
use Filament\Support\Frontend\Frontend;
use Filament\Support\Frontend\IconRegistry;
use Illuminate\Http\Request;

/**
 * The layout props shared with every page of a panel that uses the Inertia driver.
 */
class PanelSerializer
{
    /**
     * @return array<string, mixed>
     */
    public function serialize(Request $request): array
    {
        $panel = Filament::getCurrentOrDefaultPanel();

        // Built before the icons are listed, so the icons it uses are among them.
        $layout = app(LayoutSerializer::class)->serialize();

        return [
            'panel' => [
                'id' => $panel->getId(),
                'brandName' => Frontend::text($panel->getBrandName()),
                'hasDarkMode' => $panel->hasDarkMode(),
                'isDarkModeForced' => $panel->isDarkModeForced(),
            ],
            'layout' => $layout,
            'notifications' => $this->getNotifications(),
            'icons' => app(IconRegistry::class)->all(),
        ];
    }

    /**
     * @return array<array<string, mixed>>
     */
    protected function getNotifications(): array
    {
        $mailbox = app(NotificationMailbox::class);
        $mailbox->flush();

        return array_map(
            fn (array $notification): array => Notification::fromArray($notification)->toFrontendArray(),
            $mailbox->tryPull() ?? [],
        );
    }
}
