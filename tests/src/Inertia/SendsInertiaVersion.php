<?php

namespace Filament\Tests\Inertia;

use Filament\Facades\Filament;
use Filament\Inertia\Http\Middleware\HandleInertiaRequests;
use Illuminate\Http\Request;
use Illuminate\Routing\Route;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

/**
 * Sends the asset version an Inertia client would send with an Inertia request (`X-Inertia`) that has none: the
 * version of the panel the URL belongs to, which includes the panel's ID. Without it, every Inertia `GET` would be
 * answered as a visit from another panel (a `409` asking for a full page load). A test that sends its own
 * `X-Inertia-Version` keeps it.
 */
trait SendsInertiaVersion
{
    /**
     * @param  string  $method
     * @param  string  $uri
     * @param  array<mixed>  $parameters
     * @param  array<mixed>  $cookies
     * @param  array<mixed>  $files
     * @param  array<mixed>  $server
     * @param  string | null  $content
     */
    public function call($method, $uri, $parameters = [], $cookies = [], $files = [], $server = [], $content = null): TestResponse
    {
        if (isset($server['HTTP_X_INERTIA']) && (! isset($server['HTTP_X_INERTIA_VERSION']))) {
            $version = $this->getInertiaVersionForUri($method, $uri);

            if (filled($version)) {
                $server['HTTP_X_INERTIA_VERSION'] = $version;
            }
        }

        return parent::call($method, $uri, $parameters, $cookies, $files, $server, $content);
    }

    protected function getInertiaVersionForUri(string $method, string $uri): ?string
    {
        $request = Request::create($this->prepareUrlForRequest($uri), $method);

        try {
            $route = app('router')->getRoutes()->match($request);
        } catch (HttpExceptionInterface) {
            return null;
        }

        $panelId = collect($route instanceof Route ? $route->gatherMiddleware() : [])
            ->first(fn (mixed $middleware): bool => is_string($middleware) && str_starts_with($middleware, 'panel:'));

        if (blank($panelId)) {
            return null;
        }

        $previousPanel = Filament::getCurrentPanel();

        Filament::setCurrentPanel(Str::after($panelId, 'panel:'));

        try {
            return app(HandleInertiaRequests::class)->version($request);
        } finally {
            Filament::setCurrentPanel($previousPanel);
        }
    }
}
