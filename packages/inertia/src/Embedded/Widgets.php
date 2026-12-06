<?php

namespace Filament\Inertia\Embedded;

use Closure;
use Filament\Inertia\ComponentRegistry;
use Filament\Inertia\Exceptions\ViewNotAvailableException;
use Filament\Inertia\FrontendBundle;
use Filament\Inertia\Hosts\HostLifecycle;
use Filament\Inertia\Serializers\PageSerializer;
use Filament\Inertia\Widgets\AccountWidget;
use Filament\Inertia\Widgets\ChartWidget;
use Filament\Inertia\Widgets\FilamentInfoWidget;
use Filament\Inertia\Widgets\StatsOverviewWidget;
use Filament\Inertia\Widgets\TableWidget;
use Filament\Inertia\Widgets\Widget;
use Filament\Schemas\Components\Livewire;
use Filament\Support\Frontend\IconRegistry;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Widgets\WidgetConfiguration;
use Illuminate\Support\Str;
use Inertia\DeferProp;
use Inertia\Inertia;

/**
 * Widgets on a page of a `->react()` panel (the dashboard's, and a page's header and footer widgets). Each one
 * is built on the server for the request, with the data the page gives it, and only when `canView()` allows
 * it. A stats overview widget is sent as its content schema, a table widget as its table (with its query
 * string state under a prefix, and its actions naming the widget in their context, `widget`), a chart widget as
 * its chart's data for the `chart` Alpine component, a custom widget (its own `$view`) as that view and its plain view
 * data, rendered by the component registered under the view. Other widgets render nothing.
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
        $configuration = $this->getConfigurations($page)[$key] ?? null;

        if (! $configuration) {
            return null;
        }

        return $this->build($configuration['class'], $configuration['properties']);
    }

    /**
     * The page's visible widgets (dashboard, header and footer), keyed by their key, with the properties they are
     * built with: the page's widget data and the widget's own (`lazy` among them).
     *
     * @return array<string, array{class: class-string, properties: array<string, mixed>}>
     */
    public function getConfigurations(object $page): array
    {
        $widgets = [];

        foreach (['getVisibleWidgets', 'getVisibleHeaderWidgets', 'getVisibleFooterWidgets'] as $method) {
            if (method_exists($page, $method)) {
                $widgets = [...$widgets, ...$page->{$method}()];
            }
        }

        $configurations = [];

        foreach ($widgets as $widget) {
            $class = ($widget instanceof WidgetConfiguration) ? $widget->widget : $widget;

            $properties = ($widget instanceof WidgetConfiguration)
                ? [...$class::getDefaultProperties(), ...$widget->getProperties()]
                : $class::getDefaultProperties();

            $configurations[static::getKey($class)] ??= [
                'class' => $class,
                'properties' => [
                    ...(method_exists($page, 'getWidgetData') ? $page->getWidgetData() : []),
                    ...$properties,
                ],
            ];
        }

        return $configurations;
    }

    /**
     * The page's `widgets` prop: each visible widget's content, keyed by the widget's key, as a closure, or, for a
     * lazy widget, as a deferred prop, which the browser asks for once the page is shown. One widget can be reloaded
     * alone (`only: ['widgets.latest-posts']`), as polling does.
     *
     * @return array<string, Closure | DeferProp>
     */
    public function getProps(object $page): array
    {
        $props = [];

        foreach ($this->getConfigurations($page) as $key => $configuration) {
            if (! is_subclass_of($configuration['class'], Widget::class)) {
                continue;
            }

            $serialize = function () use ($configuration, $key): ?array {
                $host = $this->build($configuration['class'], $configuration['properties']);

                if (! $host) {
                    return null;
                }

                // The icons the content uses, as the widget is not serialised with the page whose icon map it would share.
                $content = [...$this->serializeContent($host, $key), 'icons' => app(IconRegistry::class)->all()];

                ComponentRegistry::ensureViewsAreAvailable($content);

                if (filled($content['view'] ?? null) && ComponentRegistry::shouldCheckViews() && (! ComponentRegistry::hasComponent($content['view']))) {
                    throw new ViewNotAvailableException($content['view'], framework: FrontendBundle::current());
                }

                return $content;
            };

            $props[$key] = ($configuration['properties']['lazy'] ?? false)
                ? Inertia::defer($serialize, 'widgets')
                : $serialize;
        }

        return $props;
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

        // The content is the page's `widgets` prop (`getProps()`), so a lazy widget can be deferred and a polling one
        // reloaded alone; the schema only places the widget.
        return [
            'widget' => $key,
            // The widget is the grid item of the page's widget grid, as its Blade root element is.
            'widgetGridColumn' => ['class' => $gridColumn->get('class'), 'style' => $gridColumn->get('style')],
            'isLazy' => (bool) ($component->getComponentProperties()['lazy'] ?? false),
            'pollingInterval' => method_exists($host, 'getPollingIntervalInMilliseconds') ? $host->getPollingIntervalInMilliseconds() : null,
            'loadingLabel' => __('filament::loading.label'),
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
                'table' => [
                    ...RelationManagers::addContext(
                        app(PageSerializer::class)->serializeTable($host, RelationManagers::getQueryStringPrefix($key)) ?? [],
                        $key,
                        contextKey: 'widget',
                    ),
                    'host' => ['widget' => $key],
                ],
            ],
            $host instanceof StatsOverviewWidget => [
                'widget' => $key,
                'widgetClass' => 'fi-wi-stats-overview',
                'content' => $host->getSchema('content')?->toFrontendArray(),
            ],
            $host instanceof ChartWidget => [
                'widget' => $key,
                'widgetClass' => 'fi-wi-chart',
                'chart' => [
                    ...$host->getFrontendChartData(),
                    'filterParameter' => RelationManagers::getQueryStringPrefix($key) . 'filter',
                ],
            ],
            // A custom widget (its own `$view`): the component registered under that view renders it, with the plain
            // data of its `getViewData()`.
            // Filament's own account and info widgets have Blade views and no front-end component yet: they render nothing.
            (! $host instanceof AccountWidget) && (! $host instanceof FilamentInfoWidget) && filled($view = method_exists($host, 'getFrontendView') ? $host->getFrontendView() : null) => [
                'widget' => $key,
                'widgetClass' => null,
                'view' => $view,
                'viewData' => $host->getFrontendViewData(),
            ],
            default => [],
        };
    }
}
