<?php

namespace Filament\Inertia\Serializers;

use Filament\Enums\GlobalSearchPosition;
use Filament\Facades\Filament;
use Filament\GlobalSearch\GlobalSearchResult;
use Filament\Panel;
use Filament\Support\Frontend\Frontend;
use Filament\Support\Icons\Heroicon;
use Filament\View\PanelsIconAlias;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;

/**
 * The panel's global search as data: the field's configuration for the layout, and the results of a search for
 * the page's `global-search` endpoint, as `filament-panels::livewire.global-search` renders them.
 */
class GlobalSearchSerializer
{
    /**
     * @return array<string, mixed> | null
     */
    public function serialize(Panel $panel): ?array
    {
        if (! Filament::isGlobalSearchEnabled()) {
            return null;
        }

        return [
            'position' => ($panel->getGlobalSearchPosition() === GlobalSearchPosition::Sidebar) ? 'sidebar' : 'topbar',
            'label' => __('filament-panels::global-search.field.label'),
            'placeholder' => __('filament-panels::global-search.field.placeholder'),
            'instructions' => __('filament-panels::global-search.field.instructions'),
            'resultsLabel' => __('filament-panels::global-search.results_label'),
            'loadingMessage' => __('filament-panels::global-search.loading_message'),
            'failureMessage' => __('filament-panels::global-search.failure_message'),
            'debounce' => DatabaseNotificationsSerializer::getIntervalInMilliseconds($panel->getGlobalSearchDebounce()) ?? 500,
            'keyBindings' => array_values($panel->getGlobalSearchKeyBindings()),
            'suffix' => $panel->getGlobalSearchFieldSuffix(),
            'icon' => Frontend::icon(Heroicon::MagnifyingGlass, PanelsIconAlias::GLOBAL_SEARCH_FIELD),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function search(string $search): array
    {
        $search = trim($search);
        $results = filled($search) ? Filament::getGlobalSearchProvider()?->getResults($search) : null;

        $categories = collect($results?->getCategories() ?? [])
            ->map(fn (iterable $groupedResults): Collection => collect($groupedResults))
            ->filter(fn (Collection $groupedResults): bool => $groupedResults->isNotEmpty())
            ->map(fn (Collection $groupedResults, string $label): array => [
                'label' => $label,
                'results' => $groupedResults
                    ->map(fn (GlobalSearchResult $result): array => [
                        'title' => Frontend::text($result->title),
                        'url' => $result->url,
                        'details' => collect($result->details)
                            ->map(fn (mixed $value, string | int $label): array => [
                                'label' => Arr::isAssoc($result->details) ? (string) $label : null,
                                'value' => (string) $value,
                            ])
                            ->values()
                            ->all(),
                    ])
                    ->values()
                    ->all(),
            ])
            ->values();

        $count = $categories->sum(fn (array $category): int => count($category['results']));

        return [
            'query' => $search,
            'message' => $count
                ? trans_choice('filament-panels::global-search.results_count', $count, ['count' => $count])
                : __('filament-panels::global-search.no_results_message'),
            'categories' => $categories->all(),
        ];
    }
}
