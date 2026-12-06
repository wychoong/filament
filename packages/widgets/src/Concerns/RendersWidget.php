<?php

namespace Filament\Widgets\Concerns;

use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Concerns\CanBeLazyLoaded;
use Filament\Support\Frontend\Frontend;
use Filament\Widgets\WidgetConfiguration;
use Illuminate\Contracts\View\View;

trait RendersWidget
{
    use CanAuthorizeAccess;
    use CanBeLazyLoaded;

    protected static bool $isDiscovered = true;

    protected static ?int $sort = null;

    /**
     * @var view-string
     */
    protected string $view;

    /**
     * @var int | string | array<string, int | null>
     */
    protected int | string | array $columnSpan = 1;

    /**
     * @var int | string | array<string, int | null>
     */
    protected int | string | array $columnStart = [];

    #[Unexposed]
    public static function canView(): bool
    {
        return true;
    }

    #[Unexposed]
    public static function getSort(): int
    {
        return static::$sort ?? -1;
    }

    /**
     * @return int | string | array<string, int | null>
     */
    #[Unexposed]
    public function getColumnSpan(): int | string | array
    {
        return $this->columnSpan;
    }

    /**
     * @return int | string | array<string, int | null>
     */
    #[Unexposed]
    public function getColumnStart(): int | string | array
    {
        return $this->columnStart;
    }

    /**
     * @return array<string, mixed>
     */
    protected function getViewData(): array
    {
        return [];
    }

    /**
     * The widget's `$view`, if it has one: the component a JavaScript front end renders for a custom widget.
     */
    #[Unexposed]
    public function getFrontendView(): ?string
    {
        return $this->view ?? null;
    }

    /**
     * The plain data of `getViewData()` (scalars, `null` and arrays of them) for a custom widget's front-end component;
     * other values are left out, so the front end never receives an object.
     *
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function getFrontendViewData(): array
    {
        return array_filter($this->getViewData(), Frontend::isPlainData(...));
    }

    #[Unexposed]
    public static function isDiscovered(): bool
    {
        return static::$isDiscovered;
    }

    /**
     * @param  array<string, mixed>  $properties
     */
    #[Unexposed]
    public static function make(array $properties = []): WidgetConfiguration
    {
        return app(WidgetConfiguration::class, ['widget' => static::class, 'properties' => $properties]);
    }

    /**
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function getPlaceholderData(): array
    {
        return [
            'columnSpan' => $this->getColumnSpan(),
            'columnStart' => $this->getColumnStart(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    #[Unexposed]
    public static function getDefaultProperties(): array
    {
        $properties = [];

        if (static::isLazyLoaded()) {
            $properties['lazy'] = true;
        }

        return $properties;
    }
}
