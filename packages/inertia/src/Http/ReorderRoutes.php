<?php

namespace Filament\Inertia\Http;

use Filament\Facades\Filament;
use Filament\Inertia\Http\Controllers\PageController;
use Filament\Inertia\Http\Middleware\HandleInertiaRequests;
use Filament\Inertia\Resources\Pages\EditRecord;
use Filament\Inertia\Resources\Pages\ListRecords;
use Filament\Inertia\Resources\Pages\ManageRelatedRecords;
use Filament\Inertia\Resources\Pages\ViewRecord;
use Filament\Panel;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Route as RouteFacade;
use ReflectionMethod;

/**
 * Reordering the records of a resource's tables in `->react()` panels is a route of the resource, beside its page
 * routes, rather than an endpoint header on the page URL:
 *
 * - the index page's table: `POST {slug}/reorder`, named `{resource route base}.reorder`;
 * - a `ManageRelatedRecords` page's table: `POST {page path}/reorder`, named `{resource route base}.{page}.reorder`;
 * - a relation manager's table on a record page (edit or view): `POST {page path}/relation-managers/{relationManager}/reorder`,
 *   named `{resource route base}.{page}.relation-managers.reorder`.
 *
 * They are registered inside the resource's route group, so the panel, tenancy, cluster and parent resource prefixes,
 * names and middleware are the pages' own. Each is served by `PageController`, which mounts the same page (so the
 * record and owner record are resolved and authorised as for a visit) and runs the shared reordering logic. Tables
 * without a resource (table widgets, custom pages) keep the page's `reorder` endpoint header.
 */
class ReorderRoutes
{
    public const RELATION_MANAGER_ROUTE_PARAMETER = 'relationManager';

    /**
     * Registers the reorder route of a resource page, if its table (or its relation managers' tables) has one, with
     * the page's own route middleware.
     *
     * @param  class-string  $page
     */
    public function register(Panel $panel, string $path, string $page): ?Route
    {
        $suffix = $this->getPathSuffix($page);

        if ($suffix === null) {
            return null;
        }

        return RouteFacade::post(trim(trim($path, '/') . '/' . $suffix, '/'), PageController::class)
            ->defaults(PageController::PAGE_ROUTE_PARAMETER, $page)
            ->defaults(PageController::ENDPOINT_ROUTE_PARAMETER, 'reorder')
            ->middleware(HandleInertiaRequests::class)
            ->middleware($page::getRouteMiddleware($panel))
            ->withoutMiddleware($page::getWithoutRouteMiddleware($panel))
            ->name($this->getRelativeRouteName($page));
    }

    /**
     * @param  class-string  $page
     */
    protected function getPathSuffix(string $page): ?string
    {
        if (is_subclass_of($page, ListRecords::class) || is_subclass_of($page, ManageRelatedRecords::class)) {
            return 'reorder';
        }

        if ($this->hasRelationManagers($page)) {
            return 'relation-managers/{' . static::RELATION_MANAGER_ROUTE_PARAMETER . '}/reorder';
        }

        return null;
    }

    /**
     * Whether a record page can have relation managers: its resource has relations, or the page declares its own.
     *
     * @param  class-string  $page
     */
    protected function hasRelationManagers(string $page): bool
    {
        if ((! is_subclass_of($page, EditRecord::class)) && (! is_subclass_of($page, ViewRecord::class))) {
            return false;
        }

        if (filled($page::getResource()::getRelations())) {
            return true;
        }

        $declaringClass = (new ReflectionMethod($page, 'getRelationManagers'))->getDeclaringClass()->getName();

        return ! in_array($declaringClass, [EditRecord::class, ViewRecord::class], strict: true);
    }

    /**
     * The route's name inside the resource's route group.
     *
     * @param  class-string  $page
     */
    protected function getRelativeRouteName(string $page): string
    {
        if (is_subclass_of($page, ListRecords::class)) {
            return 'reorder';
        }

        $pageName = $page::getResourcePageName();

        if (is_subclass_of($page, ManageRelatedRecords::class)) {
            return "{$pageName}.reorder";
        }

        return "{$pageName}.relation-managers.reorder";
    }

    /**
     * The URL a table posts its new order to, for a page's own table (`$table` empty) or a relation manager's
     * (`['relationManager' => key]`), or `null` when the table has no reorder route and keeps the page's `reorder`
     * endpoint header (widgets, custom pages).
     *
     * @param  array<string, mixed>  $table
     */
    public function getUrl(object $page, array $table = []): ?string
    {
        $name = $this->getRouteName($page, $table);

        if ($name === null) {
            return null;
        }

        $parameters = request()->route()?->parameters() ?? [];
        unset($parameters[PageController::PAGE_ROUTE_PARAMETER], $parameters[PageController::ENDPOINT_ROUTE_PARAMETER]);

        if (filled($table['relationManager'] ?? null)) {
            $parameters[static::RELATION_MANAGER_ROUTE_PARAMETER] = $table['relationManager'];
        }

        return route($name, $parameters);
    }

    /**
     * The full name of the reorder route of a page's table, or of one of its relation managers' tables, if one is
     * registered.
     *
     * @param  array<string, mixed>  $table
     */
    public function getRouteName(object $page, array $table = []): ?string
    {
        if (filled($table['widget'] ?? null)) {
            return null;
        }

        $isRelationManager = filled($table['relationManager'] ?? null);

        if ($isRelationManager ? (! $this->hasRelationManagers($page::class)) : ((! ($page instanceof ListRecords)) && (! ($page instanceof ManageRelatedRecords)))) {
            return null;
        }

        $name = $page::getResource()::getRouteBaseName(Filament::getCurrentOrDefaultPanel()) . '.' . $this->getRelativeRouteName($page::class);

        return RouteFacade::has($name) ? $name : null;
    }
}
