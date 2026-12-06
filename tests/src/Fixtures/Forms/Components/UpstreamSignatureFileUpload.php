<?php

namespace Filament\Tests\Fixtures\Forms\Components;

use Filament\Forms\Components\FileUpload;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;

/**
 * A file upload field that overrides the methods taking an uploaded file with Filament 5.x's own signatures (Livewire's
 * `TemporaryUploadedFile`), as Livewire applications do.
 */
class UpstreamSignatureFileUpload extends FileUpload
{
    /**
     * @var array<string>
     */
    public static array $calls = [];

    public function saveUploadedFile(TemporaryUploadedFile $file): ?string
    {
        static::$calls[] = 'saveUploadedFile:' . $file->getClientOriginalName();

        return parent::saveUploadedFile($file);
    }

    public function getUploadedFileNameForStorage(TemporaryUploadedFile $file): string
    {
        static::$calls[] = 'getUploadedFileNameForStorage:' . $file->getClientOriginalName();

        return 'upstream-' . $file->getClientOriginalName();
    }

    public function removeUploadedFile(string $fileKey): string | TemporaryUploadedFile | null
    {
        static::$calls[] = 'removeUploadedFile:' . $fileKey;

        return parent::removeUploadedFile($fileKey);
    }
}
