<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Forms\Components\TextInput;
use Filament\Notifications\Notification;
use Filament\Pages\Page;

class ActionsPage extends Page
{
    protected static ?string $slug = 'actions';

    protected static ?string $title = 'Actions';

    public static bool $isSecretVisible = false;

    public static bool $isLockedDisabled = true;

    protected function getHeaderActions(): array
    {
        return [
            $this->getGreetAction(),
            $this->getPublishAction(),
            $this->getRenameAction(),
            $this->getLeaveAction(),
            $this->getSecretAction(),
            $this->getLockedAction(),
        ];
    }

    private function getGreetAction(): Action
    {
        return Action::make('greet')
            ->action(fn (?object $inertia): Notification => Notification::make()
                ->title('Hello from ' . class_basename($inertia))
                ->success()
                ->send());
    }

    private function getPublishAction(): Action
    {
        return Action::make('publish')
            ->requiresConfirmation()
            ->modalDescription('The post will be visible to everyone.')
            ->action(fn (): Notification => Notification::make()
                ->title('Published')
                ->success()
                ->send());
    }

    private function getRenameAction(): Action
    {
        return Action::make('rename')
            ->fillForm(['name' => 'Draft'])
            ->schema([
                TextInput::make('name')
                    ->required()
                    ->maxLength(10),
            ])
            ->action(fn (array $data): Notification => Notification::make()
                ->title("Renamed to {$data['name']}")
                ->success()
                ->send());
    }

    private function getLeaveAction(): Action
    {
        return Action::make('leave')
            ->action(fn () => $this->redirect('/react/spike'));
    }

    private function getSecretAction(): Action
    {
        return Action::make('secret')
            ->visible(fn (): bool => static::$isSecretVisible)
            ->action(fn (): Notification => Notification::make()
                ->title('Secret ran')
                ->send());
    }

    private function getLockedAction(): Action
    {
        return Action::make('locked')
            ->disabled(fn (): bool => static::$isLockedDisabled)
            ->action(fn (): Notification => Notification::make()
                ->title('Locked ran')
                ->send());
    }
}
