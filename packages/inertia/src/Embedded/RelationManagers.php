<?php

namespace Filament\Inertia\Embedded;

use Filament\Inertia\Hosts\HostLifecycle;
use Filament\Inertia\Http\ReorderRoutes;
use Filament\Inertia\Resources\RelationManagers\RelationManager;
use Filament\Inertia\Serializers\PageSerializer;
use Filament\Resources\RelationManagers\RelationGroup;
use Filament\Resources\RelationManagers\RelationManagerConfiguration;
use Filament\Schemas\Components\Livewire;
use Illuminate\Support\Str;

/**
 * Relation managers on a record page of a `->react()` panel. Each one is built on the server for the request,
 * as Livewire builds a nested component: from the page's own record and class, never from the request. Its
 * table is sent as data inside the page's content schema, with its query string state under a prefix
 * (`comments_search`, `comments_page`…), and its actions are opened and run through the page's action
 * requests with the relation manager named in the action's context (`relationManager`).
 */
class RelationManagers
{
    /**
     * The name a relation manager has in requests: its class name, in kebab case, without the
     * `RelationManager` suffix (`CommentsRelationManager` is `comments`).
     *
     * @param  class-string  $class
     */
    public static function getKey(string $class): string
    {
        return Str::kebab(Str::beforeLast(class_basename($class), 'RelationManager')) ?: Str::kebab(class_basename($class));
    }

    public static function getQueryStringPrefix(string $key): string
    {
        return Str::snake(Str::camel($key)) . '_';
    }

    /**
     * The relation manager of the page with this key, built for the page's record, or `null` when the page has
     * none with that key or the user cannot view it for the record.
     */
    public function resolve(object $page, string $key): ?object
    {
        if ((! method_exists($page, 'getCachedRelationManagers')) || (! method_exists($page, 'getRecord'))) {
            return null;
        }

        foreach ($page->getCachedRelationManagers() as $manager) {
            $managers = ($manager instanceof RelationGroup)
                ? $manager->ownerRecord($page->getRecord())->pageClass($page::class)->getManagers()
                : [$manager];

            foreach ($managers as $groupedManager) {
                $class = ($groupedManager instanceof RelationManagerConfiguration) ? $groupedManager->relationManager : $groupedManager;

                if (static::getKey($class) !== $key) {
                    continue;
                }

                $properties = ($groupedManager instanceof RelationManagerConfiguration)
                    ? [...$class::getDefaultProperties(), ...$groupedManager->getProperties()]
                    : $class::getDefaultProperties();

                return $this->build($page, $class, $properties);
            }
        }

        return null;
    }

    /**
     * @param  class-string  $class
     * @param  array<string, mixed>  $properties
     */
    public function build(object $page, string $class, array $properties = []): ?object
    {
        if (! is_subclass_of($class, RelationManager::class)) {
            return null;
        }

        $record = $page->getRecord();

        if (! $class::canViewForRecord($record, $page::class)) {
            return null;
        }

        $prefix = static::getQueryStringPrefix(static::getKey($class));

        $host = app(HostLifecycle::class)->mount($class, isEmbedded: true, queryStringPrefix: $prefix, properties: [
            ...collect($properties)->except(['record', 'lazy', 'ownerRecord', 'pageClass'])->all(),
            'ownerRecord' => $record,
            'pageClass' => $page::class,
        ]);

        // The page's own `page` parameter belongs to the page's table, if it has one.
        $pageName = $host->getTablePaginationPageName();
        $host->paginators[$pageName] = request()->query($prefix . $pageName, 1);

        return $host;
    }

    /**
     * The props of a `Livewire` schema component that embeds a relation manager: its key and its table.
     *
     * @return array<string, mixed>
     */
    public function serialize(Livewire $component): array
    {
        $page = $component->getLivewire();
        $class = $component->getComponent();

        if ((! is_subclass_of($class, RelationManager::class)) || (! method_exists($page, 'getRecord'))) {
            return [];
        }

        $host = $this->build($page, $class, $component->getComponentProperties());

        if (! $host) {
            return [];
        }

        $key = static::getKey($class);

        return [
            'relationManager' => $key,
            'table' => [
                ...static::addContext(
                    app(PageSerializer::class)->serializeTable($host, static::getQueryStringPrefix($key), reorderUrl: fn (): ?string => app(ReorderRoutes::class)->getUrl($page, ['relationManager' => $key])) ?? [],
                    $key,
                ),
                // Named in requests about the table that are not actions, such as saving an editable column.
                'host' => ['relationManager' => $key],
            ],
        ];
    }

    /**
     * Names the relation manager in the context of every action its table sends, so the browser names it
     * when it opens or runs one.
     *
     * @param  array<mixed>  $node
     * @return array<mixed>
     */
    public static function addContext(array $node, string $key, string $contextKey = 'relationManager'): array
    {
        foreach ($node as $index => $value) {
            if (! is_array($value)) {
                continue;
            }

            if (($index === 'mount') && array_key_exists('context', $value)) {
                $value['context'] = [...$value['context'], $contextKey => $key];
            } elseif (($index === 'action') && array_key_exists('context', $value) && array_key_exists('name', $value)) {
                $value['context'] = [...$value['context'], $contextKey => $key];
            }

            $node[$index] = static::addContext($value, $key, $contextKey);
        }

        return $node;
    }
}
