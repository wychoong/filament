<?php

namespace Filament\Inertia\Assets;

use Filament\Enums\FrontendFramework;
use Filament\Support\Assets\Js;

/**
 * A component an application or a plugin built itself, as an ES module, registered for one front end under the view
 * names it provides (by default its id, which is the `$view` of the PHP class it renders). It is a script asset of
 * Filament's asset system, so `php artisan filament:assets` publishes it (to `js/{package}/components/{framework}/`)
 * and `FilamentAsset::register()` or `$panel->assets()` registers it, as `AlpineComponent` is registered; it is never
 * printed as a `<script>` tag. The root view of a panel with that front end lists its URL under each of its view
 * names, and the browser imports it the first time one of them is rendered.
 *
 * The module's default export is the component; a module providing several names (`views()`) registers them
 * itself with `registerComponents()` / `registerPages()`, or its default export is used for each name it left out.
 * Built-in view names cannot be provided: the root view leaves them out and logs a warning.
 */
abstract class FrontendComponent extends Js
{
    /**
     * @var array<string> | null
     */
    protected ?array $views = null;

    abstract public function getFramework(): FrontendFramework;

    public static function make(string $id, ?string $path = null): static
    {
        return parent::make($id, $path)
            ->module()
            ->loadedOnRequest();
    }

    /**
     * The view names (components and pages) the module provides, when it is not only its id.
     *
     * @param  array<string>  $views
     */
    public function views(array $views): static
    {
        $this->views = $views;

        return $this;
    }

    /**
     * @return array<string>
     */
    public function getViews(): array
    {
        return $this->views ?? [$this->getId()];
    }

    public function isLoadedOnRequest(): bool
    {
        return true;
    }

    /**
     * A module built straight into the public directory (the Vite preset's default output) is served where it is,
     * versioned by its modification time, and `filament:assets` leaves it alone; any other file is published.
     */
    public function isInPublicDirectory(): bool
    {
        $path = $this->getPath();

        if (blank($path) || $this->isRemote()) {
            return false;
        }

        return str_starts_with(str_replace('\\', '/', $path), str_replace('\\', '/', public_path()) . '/');
    }

    public function getSrc(): string
    {
        if (filled($devServerUrl = $this->getDevServerUrl())) {
            return $devServerUrl;
        }

        if (! $this->isInPublicDirectory()) {
            return parent::getSrc();
        }

        $relativePath = ltrim(substr(str_replace('\\', '/', (string) $this->getPath()), strlen(str_replace('\\', '/', public_path()))), '/');
        $version = file_exists((string) $this->getPath()) ? (string) filemtime((string) $this->getPath()) : $this->getVersion();

        return asset($relativePath) . '?v=' . $version;
    }

    /**
     * While the Vite preset's dev server runs (`vite dev`), a module it builds into the public directory is imported
     * from the server instead, as its source (`resources/js/filament/rating.tsx`).
     */
    public function getDevServerUrl(): ?string
    {
        if (! $this->isInPublicDirectory()) {
            return null;
        }

        $devServer = static::getDevServer($this->getFramework());

        if (! $devServer) {
            return null;
        }

        $path = str_replace('\\', '/', (string) $this->getPath());

        if (dirname($path) !== str_replace('\\', '/', (string) ($devServer['outDir'] ?? ''))) {
            return null;
        }

        $entry = $devServer['entries'][basename($path, '.js')] ?? null;

        return is_string($entry) ? rtrim((string) $devServer['url'], '/') . $entry : null;
    }

    /**
     * The dev server the Vite preset writes to `public/filament-components-{framework}.hot` while it runs: its URL,
     * the directory it builds into and each entry's source.
     *
     * @return array{url: string, outDir: string, entries: array<string, string>} | null
     */
    public static function getDevServer(FrontendFramework $framework): ?array
    {
        $hotFile = public_path("filament-components-{$framework->value}.hot");

        if (! is_file($hotFile)) {
            return null;
        }

        $devServer = json_decode((string) file_get_contents($hotFile), associative: true);

        return (is_array($devServer) && is_string($devServer['url'] ?? null)) ? $devServer : null;
    }

    public function getPublicPath(): string
    {
        return $this->isInPublicDirectory() ? (string) $this->getPath() : parent::getPublicPath();
    }

    public function getRelativePublicPath(): string
    {
        $path = config('filament.assets_path', '');

        // A view name may have a namespace (`acme::rating`), which is not a file name on every system.
        $fileName = str_replace(['::', '\\'], ['/', '/'], $this->getId());

        return ltrim("{$path}/js/{$this->getPackage()}/components/{$this->getFramework()->value}/{$fileName}.js", '/');
    }
}
