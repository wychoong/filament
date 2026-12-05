<?php

namespace Filament\Tests\Fixtures\Inertia\Pages;

use Filament\Actions\Action;
use Filament\Forms\Components\JsField;
use Filament\Inertia\Pages\Page;
use Filament\Notifications\Notification;
use Filament\Schemas\Components\Actions;
use Filament\Schemas\Components\EmbeddedSchema;
use Filament\Schemas\Components\Form;
use Filament\Schemas\Components\JsComponent;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\RawJs;

class JsRendererPage extends Page
{
    protected static ?string $slug = 'js-renderer';

    protected static ?string $title = 'JS renderer';

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill(['colour' => 'red']);
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->statePath('data')
            ->components([
                JsField::make('colour')
                    ->required()
                    ->live()
                    ->renderer(RawJs::make(<<<'JS'
                        ({ host, props }) => {
                            const input = document.createElement('input')
                            input.dataset.colourInput = ''
                            input.addEventListener('input', () => props.onChange(input.value))
                            host.append(input)

                            return {
                                update(next) {
                                    props = next
                                    if (input.value !== next.value) input.value = next.value ?? ''
                                    input.disabled = next.isDisabled
                                },
                                destroy() { input.remove() },
                            }
                        }
                        JS)),
                JsComponent::make()
                    ->key('preview')
                    ->renderer('data:text/javascript,' . rawurlencode(<<<'JS'
                        export default ({ host, props }) => {
                            const output = document.createElement('p')
                            output.dataset.preview = ''
                            host.append(output)

                            return {
                                update(next) { output.textContent = `Preview: ${next.configuration.colour}` },
                                destroy() { output.remove() },
                            }
                        }
                        JS))
                    ->rendererConfiguration(fn (Get $get): array => ['colour' => $get('colour')]),
            ]);
    }

    public function content(Schema $schema): Schema
    {
        return $schema
            ->components([
                Form::make([EmbeddedSchema::make('form')])
                    ->id('form')
                    ->livewireSubmitHandler('save')
                    ->footer([
                        Actions::make([
                            Action::make('save')->submit('save'),
                        ]),
                    ]),
            ]);
    }

    public function save(): void
    {
        $data = $this->form->getState();

        Notification::make()
            ->title("Saved {$data['colour']}")
            ->success()
            ->send();
    }
}
