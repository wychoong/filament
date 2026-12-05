<?php

namespace Filament\Tests\Fixtures\Inertia\Livewire;

use Filament\Forms\Concerns\InteractsWithForms;
use Filament\Forms\Contracts\HasForms;
use Filament\Inertia\Forms\Components\FileUpload;
use Filament\Schemas\Schema;
use Livewire\Component;

/**
 * A Livewire component that wrongly uses the Inertia driver's file upload field.
 */
class LivewireUploadForm extends Component implements HasForms
{
    use InteractsWithForms;

    /**
     * @var array<string, mixed> | null
     */
    public ?array $data = [];

    public function mount(): void
    {
        $this->form->fill();
    }

    public function form(Schema $schema): Schema
    {
        return $schema
            ->components([
                FileUpload::make('file'),
            ])
            ->statePath('data');
    }

    public function render(): string
    {
        return '<div>{{ $this->form }}</div>';
    }
}
