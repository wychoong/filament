<?php

namespace Filament\Inertia\Serializers;

use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\Hosts\QueryStringState;
use Filament\Support\Frontend\Frontend;
use Filament\Support\Frontend\IconRegistry;
use LogicException;

class PageSerializer
{
    /**
     * @return array<string, mixed>
     */
    public function serialize(object $page): array
    {
        if (! method_exists($page, 'toFrontendArray')) {
            throw new LogicException('[' . $page::class . '] cannot be rendered by the Inertia driver.');
        }

        $data = $page->toFrontendArray();

        ComponentRegistry::ensureViewsAreAvailable($data, method_exists($page, 'getView') ? $page->getView() : null);

        $context = $page->getHostContext();

        return [
            ...$data,
            'url' => request()->url(),
            'events' => array_map(fn ($event): array => $event->toArray(), $context?->getDispatchedEvents() ?? []),
            'icons' => app(IconRegistry::class)->all(),
        ];
    }

    /**
     * The stack of mounted actions (with each entry's form data) and the modals of the open ones.
     *
     * @return array{mountedActions: array<mixed>, modals: array<array<string, mixed>>, icons: array<string, array<string, mixed>>}
     */
    public function serializeMountedActions(object $page): array
    {
        if ((! method_exists($page, 'getMountedActionModalsForFrontend')) || blank($page->mountedActions ?? [])) {
            return ['mountedActions' => [], 'modals' => [], 'icons' => []];
        }

        $modals = $page->getMountedActionModalsForFrontend();

        ComponentRegistry::ensureViewsAreAvailable($modals);

        return [
            'mountedActions' => Frontend::value($page->mountedActions),
            'modals' => $modals,
            'icons' => app(IconRegistry::class)->all(),
        ];
    }

    /**
     * The page's table, when it has one, sent as its own prop so that search, sort, filters and pagination
     * can reload it alone.
     *
     * @return array<string, mixed> | null
     */
    public function serializeTable(object $page): ?array
    {
        if ((! method_exists($page, 'getTable')) || (! method_exists($page, 'getTableRecords'))) {
            return null;
        }

        $queryString = QueryStringState::getParameters($page);
        $table = $page->getTable();

        $data = $table->toFrontendArray([
            'search' => $queryString['tableSearch'] ?? null,
            'sort' => $queryString['tableSort'] ?? null,
            'filters' => $queryString['tableFilters'] ?? null,
            'perPage' => $queryString['tableRecordsPerPage'] ?? null,
            'page' => $page->getTablePaginationPageName(),
        ]);

        ComponentRegistry::ensureViewsAreAvailable($data);

        return [
            ...$data,
            'icons' => app(IconRegistry::class)->all(),
        ];
    }
}
