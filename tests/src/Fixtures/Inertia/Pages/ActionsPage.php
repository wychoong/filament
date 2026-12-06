<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Components\Utilities\Set;
use Filament\Support\Icons\Heroicon;
use Illuminate\Support\Str;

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
            $this->getComposeAction(),
            $this->getMoreActionGroup(),
        ];
    }

    private function getComposeAction(): Action
    {
        return Action::make('compose')
            ->schema([
                Select::make('kind')
                    ->options([
                        'note' => 'Note',
                        'other' => 'Other',
                    ])
                    ->native()
                    ->live(),
                TextInput::make('other')
                    ->required()
                    ->visible(fn (Get $get): bool => $get('kind') === 'other'),
                TextInput::make('title')
                    ->required()
                    ->live(onBlur: true)
                    ->afterStateUpdated(fn (Set $set, ?string $state) => $set('slug', Str::slug($state ?? ''))),
                TextInput::make('slug'),
            ])
            ->extraModalFooterActions([
                Action::make('suggest')
                    ->fillForm(fn (array $mountedActions): array => ['suggestion' => 'Re: ' . ($mountedActions[0]->getRawData()['title'] ?? '')])
                    ->schema([
                        TextInput::make('suggestion')
                            ->required(),
                    ])
                    ->action(fn (array $data): Notification => Notification::make()
                        ->title("Suggested {$data['suggestion']}")
                        ->send()),
            ])
            ->action(function (array $data, Action $action): void {
                if ($data['title'] === 'halt') {
                    Notification::make()->title('Halted')->send();

                    $action->halt();
                }

                if ($data['title'] === 'cancel') {
                    $action->cancel();
                }

                Notification::make()
                    ->title("Composed {$data['title']} ({$data['slug']})")
                    ->success()
                    ->send();
            });
    }

    private function getMoreActionGroup(): ActionGroup
    {
        return ActionGroup::make([
            Action::make('archive')
                ->icon(Heroicon::OutlinedArchiveBox)
                ->action(fn (): Notification => Notification::make()
                    ->title('Archived')
                    ->send()),
            Action::make('tag')
                ->schema([
                    TextInput::make('tag')
                        ->required(),
                ])
                ->action(fn (array $data): Notification => Notification::make()
                    ->title("Tagged {$data['tag']}")
                    ->send()),
            Action::make('hiddenInGroup')
                ->hidden()
                ->action(fn (): Notification => Notification::make()
                    ->title('Hidden ran')
                    ->send()),
        ])->label('More actions');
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
            ->action(fn () => $this->redirect(SpikePage::getUrl()));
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
