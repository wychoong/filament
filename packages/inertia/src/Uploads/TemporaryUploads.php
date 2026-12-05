<?php

namespace Filament\Inertia\Uploads;

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Stores files uploaded to pages of `react()` panels until their form is saved, and turns them into references for
 * the browser and back.
 *
 * A reference is `filament-upload:` followed by an encrypted payload (Laravel's encrypter, so it is opaque and cannot be
 * forged or altered without the application key) naming the temporary file, its original name and type, the field it
 * was uploaded to, the signed-in user and an expiry. The browser only ever holds references; a reference is turned
 * back into a file only for the same user, before it expires and while the file exists. A path sent by the browser is
 * never treated as a temporary file. Wherever a temporary file ends up in state, saving the form validates it again
 * with the rules of the field that holds it.
 */
class TemporaryUploads
{
    public const REFERENCE_PREFIX = 'filament-upload:';

    public const DIRECTORY = 'filament-inertia-tmp';

    public static function getDiskName(): string
    {
        return config('filament.inertia.temporary_file_upload_disk') ?? 'local';
    }

    public static function getLifetimeInMinutes(): int
    {
        return (int) (config('filament.inertia.temporary_file_upload_lifetime') ?? 1440);
    }

    public function store(UploadedFile $file, string $componentKey): TemporaryUploadedFile
    {
        $this->pruneExpiredFiles();

        $disk = static::getDiskName();
        $extension = $file->guessExtension() ?: $file->getClientOriginalExtension();
        $path = $file->storeAs(static::DIRECTORY, Str::random(40) . (filled($extension) ? ".{$extension}" : ''), ['disk' => $disk]);

        $reference = static::REFERENCE_PREFIX . Crypt::encryptString(json_encode([
            'disk' => $disk,
            'path' => $path,
            'name' => $file->getClientOriginalName(),
            'type' => $file->getMimeType(),
            'component' => $componentKey,
            'user' => auth()->id(),
            'expires' => now()->addMinutes(static::getLifetimeInMinutes())->getTimestamp(),
        ]));

        return new TemporaryUploadedFile($disk, $path, $file->getClientOriginalName(), $file->getMimeType(), $reference);
    }

    public static function isReference(mixed $value): bool
    {
        return is_string($value) && str_starts_with($value, static::REFERENCE_PREFIX);
    }

    /**
     * The temporary file a reference names, or `null` when the reference is malformed, forged, expired, belongs to
     * another user or the file is gone.
     */
    public function resolve(string $reference): ?TemporaryUploadedFile
    {
        if (! static::isReference($reference)) {
            return null;
        }

        try {
            $payload = json_decode(Crypt::decryptString(Str::after($reference, static::REFERENCE_PREFIX)), associative: true);
        } catch (DecryptException) {
            return null;
        }

        if (
            (! is_array($payload)) ||
            (! is_string($payload['disk'] ?? null)) ||
            (! is_string($payload['path'] ?? null)) ||
            (! str_starts_with($payload['path'], static::DIRECTORY . '/')) ||
            (($payload['user'] ?? null) !== auth()->id()) ||
            (($payload['expires'] ?? 0) < now()->getTimestamp())
        ) {
            return null;
        }

        $file = new TemporaryUploadedFile($payload['disk'], $payload['path'], (string) ($payload['name'] ?? basename($payload['path'])), $payload['type'] ?? null, $reference);

        return $file->exists() ? $file : null;
    }

    /**
     * Replaces the references in submitted state with the files they name, recursively; a reference that does not
     * resolve is removed, so it can never be saved as a path.
     *
     * @param  array<mixed>  $state
     * @return array<mixed>
     */
    public function hydrate(array $state): array
    {
        foreach ($state as $key => $value) {
            if (is_array($value)) {
                $state[$key] = $this->hydrate($value);

                continue;
            }

            if (! static::isReference($value)) {
                continue;
            }

            $file = $this->resolve($value);

            if ($file) {
                $state[$key] = $file;
            } else {
                unset($state[$key]);
            }
        }

        return $state;
    }

    /**
     * Deletes temporary files older than their lifetime, as Livewire does when a file is uploaded.
     */
    public function pruneExpiredFiles(): void
    {
        $disk = Storage::disk(static::getDiskName());
        $threshold = now()->subMinutes(static::getLifetimeInMinutes())->getTimestamp();

        foreach ($disk->files(static::DIRECTORY) as $path) {
            if (rescue(fn () => $disk->lastModified($path), report: false) < $threshold) {
                rescue(fn () => $disk->delete($path), report: false);
            }
        }
    }
}
