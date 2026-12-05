<?php

namespace Filament\Inertia\Uploads;

use Filament\Support\Uploads\TemporaryUploadedFile as TemporaryUploadedFileContract;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use JsonSerializable;

/**
 * A file the browser uploaded to a page of a `react()` panel, stored temporarily on a local disk until the form that
 * holds it is saved. In form state it is sent to the browser as its reference (see `TemporaryUploads`), never as a
 * path, and it is rebuilt from a reference only after the reference's signature and owner are checked.
 */
class TemporaryUploadedFile extends UploadedFile implements JsonSerializable, TemporaryUploadedFileContract
{
    public function __construct(
        protected string $disk,
        protected string $path,
        string $originalName,
        ?string $mimeType,
        protected string $reference,
    ) {
        parent::__construct(Storage::disk($disk)->path($path), $originalName, $mimeType, test: true);
    }

    public function getTemporaryDiskName(): string
    {
        return $this->disk;
    }

    public function getTemporaryPath(): string
    {
        return $this->path;
    }

    public function getReference(): string
    {
        return $this->reference;
    }

    public function exists(): bool
    {
        return Storage::disk($this->disk)->exists($this->path);
    }

    public function delete(): bool
    {
        return Storage::disk($this->disk)->delete($this->path);
    }

    public function getSize(): int | false
    {
        return Storage::disk($this->disk)->size($this->path);
    }

    /**
     * The reference, so state holding this file is sent to the browser as it was received.
     */
    public function jsonSerialize(): string
    {
        return $this->reference;
    }
}
