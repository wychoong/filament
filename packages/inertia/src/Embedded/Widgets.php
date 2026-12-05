<?php

namespace Filament\Inertia\Embedded;

use Filament\Inertia\Hosts\HostLifecycle;
use Filament\Inertia\Serializers\PageSerializer;
use Filament\Inertia\Widgets\StatsOverviewWidget;
use Filament\Inertia\Widgets\TableWidget;
use Filament\Inertia\Widgets\Widget;
use Filament\Schemas\Components\Livewire;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Widgets\WidgetConfiguration;
use Illuminate\Support\Str;

/**
 * Widgets on a page of a `->react()` panel (the dashboard's, and a page's header and footer widgets). Each one
 * is built on the server for the request, with the data the page gives it, and only when `canView()` allows
 * it. A stats overview widget is sent as its content schema, a table widget as its table (with its query
 * string state under a prefix, and its actions naming the widget in their context, `widget`). Other widgets
 * show the "not available" placeholder.
 */
class Widgets
{
    /**
     * @param  class-string  $class
     */
    public static function getKey(string $class): string
    {
        return Str::kebab(class_basename($class));
    }

    /**
     * The widget of the page with this key, built for the request, or `null` when the page has none with that
     * key or the user cannot view it.
     */
    public function resolve(object $page, string $key): ?object
    {
        $widgets = [];

        foreach (['getVisibleWidgets', 'getVisibleHeaderWidgets', 'getVisibleFooterWidgets'] as $method) {
            if (method_exists($page, $method)) {
                $widgets = [...$widgets, ...$page->{$method}()];
            }
        }

        foreach ($widgets as $widget) {
            $class = ($widget instanceof WidgetConfiguration) ? $widget->widget : $widget;

            if (static::getKey($class) !== $key) {
                continue;
            }

            $properties = ($widget instanceof WidgetConfiguration)
                ? [...$class::getDefaultProperties(), ...$widget->getProperties()]
                : $class::getDefaultProperties();

            return $this->build($class, [
                ...(method_exists($page, 'getWidgetData') ? $page->getWidgetData() : []),
                ...$properties,
            ]);
        }

        return null;
    }

    /**
     * @param  class-string  $class
     * @param  array<string, mixed>  $properties
     */
    public function build(string $class, array $properties = []): ?object
    {
        if ((! is_subclass_of($class, Widget::class)) || (! $class::canView())) {
            return null;
        }

        $prefix = RelationManagers::getQueryStringPrefix(static::getKey($class));

        $host = app(HostLifecycle::class)->mount($class, isEmbedded: true, queryStringPrefix: $prefix, properties: collect($properties)
            ->except(['record', 'lazy'])
            ->filter(fn (mixed $value, string $property): bool => property_exists($class, $property))
            ->all());

        if (method_exists($host, 'getTablePaginationPageName')) {
            $pageName = $host->getTablePaginationPageName();
            $host->paginators[$pageName] = request()->query($prefix . $pageName, 1);
        }

        return $host;
    }

    /**
     * @return array<string, mixed>
     */
    public function serialize(Livewire $component): array
    {
        $class = $component->getComponent();

        if (! is_subclass_of($class, Widget::class)) {
            return [];
        }

        $host = $this->build($class, $component->getComponentProperties());

        if (! $host) {
            return [];
        }

        $key = static::getKey($class);
        $gridColumn = (new FilamentComponentAttributeBag)->gridColumn($host->getColumnSpan(), $host->getColumnStart());

        return [
            // The widget is the grid item of the page's widget grid, as its Blade root element is.
            'widgetGridColumn' => ['class' => $gridColumn->get('class'), 'style' => $gridColumn->get('style')],
            ...$this->serializeContent($host, $key),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    protected function serializeContent(object $host, string $key): array
    {
        return match (true) {
            $host instanceof TableWidget => [
                'widget' => $key,
                'widgetClass' => 'fi-wi-table',
                'table' => RelationManagers::addContext(
                    app(PageSerializer::class)->serializeTable($host, RelationManagers::getQueryStringPrefix($key)) ?? [],
                    $key,
                    contextKey: 'widget',
                ),
            ],
            $host instanceof StatsOverviewWidget => [
                'widget' => $key,
                'widgetClass' => 'fi-wi-stats-overview',
                'content' => $host->getSchema('content')?->toFrontendArray(),
            ],
            default => [],
        };
    }
}
