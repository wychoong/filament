<?php

namespace Filament\Inertia\Serializers;

use Closure;
use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\Hosts\QueryStringState;
use Filament\Inertia\Http\ActionIdentity;
use Filament\Support\Frontend\Frontend;
use Filament\Support\Frontend\IconRegistry;
use Filament\Support\Icons\Heroicon;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Support\View\Components\ButtonComponent;
use Filament\View\PanelsIconAlias;
use Illuminate\Support\Arr;
use LogicException;

class PageSerializer
{
    /**
     * The `#[Url]` properties of `InteractsWithActions` that open an action from the URL.
     *
     * @var array<string>
     */
    public const DEFAULT_ACTION_PROPERTIES = [
        'defaultAction',
        'defaultActionArguments',
        'defaultActionContext',
        'defaultActionComponent',
        'defaultTableAction',
        'defaultTableActionRecord',
        'defaultTableActionArguments',
    ];

    /**
     * @return array<string, mixed>
     */
    public function serialize(object $page): array
    {
        if (! method_exists($page, 'toFrontendArray')) {
            throw new LogicException('[' . $page::class . '] cannot be rendered by the Inertia driver.');
        }

        // As Livewire runs the `rendering` hook before rendering: a record page selects its first relation manager
        // tab when the URL names none (`?relation=…`).
        if (method_exists($page, 'renderingHasRelationManagers')) {
            $page->renderingHasRelationManagers();
        }

        $data = $page->toFrontendArray();

        ComponentRegistry::ensureViewsAreAvailable($data, method_exists($page, 'getView') ? $page->getView() : null);

        $context = $page->getHostContext();

        $subNavigation = method_exists($page, 'getCachedSubNavigation') ? $page->getCachedSubNavigation() : [];

        return [
            ...$data,
            'subNavigation' => filled($subNavigation) ? [
                'position' => $page::getSubNavigationPosition()->value,
                'groups' => app(LayoutSerializer::class)->serializeNavigationGroups($subNavigation),
                // The mobile menu's trigger, as `<x-filament::button color="gray">` with a chevron after the label.
                'mobileButtonClass' => (new FilamentComponentAttributeBag)->class(['fi-btn', 'fi-size-md'])->color(ButtonComponent::make(false), 'gray')->get('class'),
                'mobileButtonIcon' => Frontend::icon(Heroicon::ChevronDown, PanelsIconAlias::SUB_NAVIGATION_MOBILE_MENU_BUTTON),
            ] : null,
            'url' => request()->url(),
            // The query string parameter of each property kept in the URL, so a component that changes a property
            // (such as tabs that follow `livewireProperty()`) can visit the URL that sets it.
            'queryStringParameters' => (object) QueryStringState::getParameters($page),
            'events' => array_map(fn ($event): array => $event->toArray(), $context?->getDispatchedEvents() ?? []),
            'icons' => app(IconRegistry::class)->all(),
        ];
    }

    /**
     * The actions open on the page after this request, root first, and their modals. Each entry has what the
     * browser sends back to name it (name, arguments, context) and its modal's form data, which fields bind
     * to at `mountedActions.{index}.data`. Contexts only carry the keys the browser may send.
     *
     * `defaultActionParameters` lists the query string parameters that open an action from the URL
     * (`?action=…`), which the browser removes once the modals they opened are closed.
     *
     * @return array{mountedActions: array<mixed>, modals: array<array<string, mixed>>, icons: array<string, array<string, mixed>>, defaultActionParameters: array<string>}
     */
    public function serializeMountedActions(object $page): array
    {
        $defaultActionParameters = array_values(array_intersect_key(
            QueryStringState::getParameters($page),
            array_flip(static::DEFAULT_ACTION_PROPERTIES),
        ));

        if ((! method_exists($page, 'getMountedActionModalsForFrontend')) || blank($page->mountedActions ?? [])) {
            return ['mountedActions' => [], 'modals' => [], 'icons' => [], 'defaultActionParameters' => $defaultActionParameters];
        }

        $modals = $page->getMountedActionModalsForFrontend();

        ComponentRegistry::ensureViewsAreAvailable($modals);

        return [
            'mountedActions' => array_map(
                fn (array $mountedAction): array => [
                    'name' => $mountedAction['name'],
                    // Empty maps are sent as objects, so the browser can add keys to them.
                    'arguments' => (object) Frontend::value($mountedAction['arguments'] ?? []),
                    'context' => (object) Arr::only($mountedAction['context'] ?? [], ActionIdentity::CONTEXT_KEYS),
                    'data' => (object) Frontend::value($mountedAction['data'] ?? []),
                ],
                array_values($page->mountedActions),
            ),
            'modals' => $modals,
            'icons' => app(IconRegistry::class)->all(),
            'defaultActionParameters' => $defaultActionParameters,
        ];
    }

    /**
     * The page's table, when it has one, sent as its own prop so that search, sort, filters and pagination
     * can reload it alone.
     *
     * @return array<string, mixed> | null
     */
    public function serializeTable(object $page, string $queryStringPrefix = '', ?Closure $reorderUrl = null): ?array
    {
        if ((! method_exists($page, 'getTable')) || (! method_exists($page, 'getTableRecords'))) {
            return null;
        }

        $queryString = QueryStringState::getParameters($page, $queryStringPrefix);
        $table = $page->getTable();

        $data = $table->toFrontendArray([
            'search' => $queryString['tableSearch'] ?? null,
            'sort' => $queryString['tableSort'] ?? null,
            'filters' => $queryString['tableFilters'] ?? null,
            'perPage' => $queryString['tableRecordsPerPage'] ?? null,
            'group' => $queryString['tableGrouping'] ?? null,
            'reordering' => $queryString['isTableReordering'] ?? null,
            'page' => $queryStringPrefix . $page->getTablePaginationPageName(),
        ]);

        ComponentRegistry::ensureViewsAreAvailable($data);

        return [
            ...$data,
            // Where a reorderable table posts its new order: a resource's reorder route, or `null` for the page's
            // `reorder` endpoint header (`ReorderRoutes`).
            'reorderUrl' => (filled($data['reordering'] ?? null) && $reorderUrl) ? $reorderUrl() : null,
            'icons' => app(IconRegistry::class)->all(),
        ];
    }
}
