<?php

namespace Filament\Inertia\Forms\Components;

use Closure;
use Filament\Forms\Components\FileUpload as BaseFileUpload;
use Filament\Inertia\Component as InertiaComponent;
use Illuminate\Http\UploadedFile;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile as LivewireTemporaryUploadedFile;
use LogicException;

/**
 * The file upload field of `react()` panels with a choice of interface: the default one (built on UI SDK's file input),
 * or FilePond with `filepond()`, as Livewire panels use it, with all its plugins and options.
 *
 * Only the Inertia driver can serve it: in a schema hosted by a Livewire component it throws, as a page of the wrong
 * driver is refused. The shared `Filament\Forms\Components\FileUpload` has no `filepond()` method.
 *
 * The shared field's public methods that take an uploaded file keep Livewire's signatures (`TemporaryUploadedFile
 * $file`), so Livewire applications that override them change nothing. This class widens their parameter to
 * `Illuminate\Http\UploadedFile`, the parent of the Inertia driver's temporary upload; the union keeps Livewire's
 * class by name, which lets PHP check the override against the parent without loading that class, so it works
 * whether Livewire is installed or not. A subclass of this class can override them with the same union.
 */
class FileUpload extends BaseFileUpload
{
    protected bool | Closure $isFilePond = false;

    protected function setUp(): void
    {
        parent::setUp();

        $this->afterStateHydrated(static function (FileUpload $component): void {
            $component->ensureServedByInertia();
        });
    }

    /**
     * Uses FilePond instead of the default interface. Options only FilePond supports (`panelLayout()`, image resizing,
     * button positions…) apply only with it.
     */
    public function filepond(bool | Closure $condition = true): static
    {
        $this->isFilePond = $condition;

        return $this;
    }

    public function isFilePond(): bool
    {
        return (bool) $this->evaluate($this->isFilePond);
    }

    public function saveUploadedFile(UploadedFile | LivewireTemporaryUploadedFile $file): ?string
    {
        return $this->storeUploadedFile($file);
    }

    public function getUploadedFileNameForStorage(UploadedFile | LivewireTemporaryUploadedFile $file): string
    {
        return $this->generateUploadedFileNameForStorage($file);
    }

    public function toEmbeddedHtml(): string
    {
        $this->ensureServedByInertia();

        return parent::toEmbeddedHtml();
    }

    /**
     * Throws when the field belongs to a schema hosted by anything other than an Inertia host.
     */
    public function ensureServedByInertia(): void
    {
        $host = $this->getHost();

        if ($host instanceof InertiaComponent) {
            return;
        }

        throw new LogicException('The file upload field [' . $this->getStatePath() . '] is [' . static::class . '], which only the Inertia driver (`->react()` panels) can serve, but it belongs to [' . $host::class . ']. Use [' . BaseFileUpload::class . '] in Livewire components.');
    }
}
