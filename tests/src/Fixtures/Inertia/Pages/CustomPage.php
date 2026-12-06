<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;

/**
 * A page rendered by an application's own page component (`fixtures.custom-page`), with its plain view data and a
 * header action the component's `Page` layout renders.
 */
class CustomPage extends Page
{
    protected static ?string $slug = 'custom-page';

    protected static ?string $title = 'Custom page';

    protected static bool $shouldRegisterNavigation = false;

    protected string $view = 'fixtures.custom-page';

    /**
     * @return array<Action>
     */
    protected function getHeaderActions(): array
    {
        return [
            Action::make('wave')
                ->action(fn () => Notification::make()->title('Waved back')->send()),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function getViewData(): array
    {
        return [
            'greeting' => 'Hello from a custom page',
            'page' => $this,
        ];
    }
}
