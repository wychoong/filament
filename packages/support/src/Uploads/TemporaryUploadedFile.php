<?php

namespace Filament\Support\Uploads;

/**
 * A file uploaded by the browser and stored temporarily until the form that holds it is saved, as Livewire's
 * `TemporaryUploadedFile` is. Front-end drivers other than Livewire implement it (the Inertia driver's uploads), so the
 * file upload field stores, validates and deletes temporary files without depending on a driver.
 */
interface TemporaryUploadedFile
{
    /**
     * The name of the disk the temporary file is stored on.
     */
    public function getTemporaryDiskName(): string;

    /**
     * The path of the temporary file on its disk.
     */
    public function getTemporaryPath(): string;

    public function exists(): bool;

    public function delete(): bool;
}
