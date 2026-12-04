<?php

namespace Filament\Inertia\Serializers;

use Filament\Inertia\ComponentRegistry;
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
}
