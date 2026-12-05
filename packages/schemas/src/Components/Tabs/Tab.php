<?php

namespace Filament\Schemas\Components\Tabs;

use BackedEnum;
use Closure;
use Filament\Schemas\Components\Component;
use Filament\Schemas\Components\Concerns\HasLabel;
use Filament\Schemas\Components\Tabs;
use Filament\Support\Components\Contracts\HasEmbeddedView;
use Filament\Support\Concerns\HasBadge;
use Filament\Support\Concerns\HasBadgeTooltip;
use Filament\Support\Concerns\HasIcon;
use Filament\Support\Concerns\HasIconPosition;
use Filament\Support\Enums\IconPosition;
use Filament\Support\Enums\IconSize;
use Filament\Support\Frontend\Frontend;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Support\View\Components\BadgeComponent;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Js;
use Illuminate\Support\Str;

class Tab extends Component implements HasEmbeddedView
{
    use HasBadge;
    use HasBadgeTooltip;
    use HasIcon;
    use HasIconPosition;
    use HasLabel;

    protected ?string $publishedViewOverrideCheckPath = 'filament-schemas::components.tabs.tab';

    protected ?Closure $modifyQueryUsing = null;

    protected bool | Closure $shouldExcludeQueryWhenResolvingRecord = false;

    protected string | BackedEnum | Htmlable | Closure | null $badgeIcon = null;

    protected IconPosition | string | Closure | null $badgeIconPosition = null;

    protected bool | Closure $isBadgeLazyLoaded = false;

    final public function __construct(string | Htmlable | Closure | null $label = null)
    {
        $this->label($label);
    }

    public static function make(string | Htmlable | Closure | null $label = null): static
    {
        $static = app(static::class, ['label' => $label]);
        $static->configure();

        return $static;
    }

    protected function setUp(): void
    {
        parent::setUp();

        $this->key(function (Tab $component): string {
            $label = $component->getLabel();
            $statePath = $component->getStatePath();

            return Str::slug(Str::transliterate($label, strict: true)) . '::' . (filled($statePath) ? "{$statePath}::tab" : 'tab');
        }, isInheritable: false);
    }

    /**
     * @return array<string, int | null>
     */
    public function getAllColumns(): array
    {
        if ($this->columns === null) {
            return $this->getContainer()->getAllColumns();
        }

        return parent::getAllColumns();
    }

    public function query(?Closure $callback): static
    {
        $this->modifyQueryUsing($callback);

        return $this;
    }

    public function modifyQueryUsing(?Closure $callback): static
    {
        $this->modifyQueryUsing = $callback;

        return $this;
    }

    /**
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $query
     * @return Builder<TModel>
     */
    public function modifyQuery(Builder $query): Builder
    {
        return $this->evaluate($this->modifyQueryUsing, [
            'query' => $query,
        ]) ?? $query;
    }

    public function badgeIcon(string | BackedEnum | Htmlable | Closure | null $icon): static
    {
        $this->badgeIcon = $icon;

        return $this;
    }

    public function badgeIconPosition(IconPosition | string | Closure | null $position): static
    {
        $this->badgeIconPosition = $position;

        return $this;
    }

    public function getBadgeIcon(?string $badge = null): string | BackedEnum | Htmlable | null
    {
        return $this->evaluate($this->badgeIcon, [
            'badge' => $badge,
        ]);
    }

    public function getBadgeIconPosition(?string $badge = null): IconPosition | string
    {
        return $this->evaluate($this->badgeIconPosition, [
            'badge' => $badge,
        ]) ?? IconPosition::Before;
    }

    public function lazyLoadedBadge(bool | Closure $condition = true): static
    {
        $this->isBadgeLazyLoaded = $condition;

        return $this;
    }

    /**
     * @deprecated Use `lazyLoadedBadge()` instead.
     */
    public function deferBadge(bool | Closure $condition = true): static
    {
        return $this->lazyLoadedBadge($condition);
    }

    public function isBadgeLazyLoaded(): bool
    {
        return (bool) $this->evaluate($this->isBadgeLazyLoaded);
    }

    /**
     * @deprecated Use `isBadgeLazyLoaded()` instead.
     */
    public function isBadgeDeferred(): bool
    {
        return $this->isBadgeLazyLoaded();
    }

    public function getTabId(): string
    {
        if (filled($id = $this->getExtraAttributeBag()->get('id'))) {
            return $id;
        }

        /** @var Tabs $tabs */
        $tabs = $this->getContainer()->getParentComponent();

        return 'fi-sc-tab-' . hash('xxh128', json_encode([
            $this->getLivewire()->getId(),
            $tabs->getContainer()->getInheritanceKey(),
            $tabs->getKey() ?? $tabs->getId(),
            $this->getKey(isAbsolute: false),
        ], JSON_THROW_ON_ERROR));
    }

    public function getPanelId(): string
    {
        return $this->getId() ?? ($this->getTabId() . '-panel');
    }

    public function getTabVisibilityJs(): string
    {
        $hiddenJs = $this->getHiddenJs();
        $visibleJs = $this->getVisibleJs();

        return match ([filled($hiddenJs), filled($visibleJs)]) {
            [true, true] => "(! ({$hiddenJs})) && ({$visibleJs})",
            [true, false] => "! ({$hiddenJs})",
            [false, true] => "({$visibleJs})",
            default => 'true',
        };
    }

    public function toEmbeddedHtml(): string
    {
        $key = $this->getKey(isAbsolute: false);
        /** @var Tabs $tabs */
        $tabs = $this->getContainer()->getParentComponent();
        $livewireProperty = $tabs->getLivewireProperty();

        if (! $tabs->hasTabPanels()) {
            return '';
        }

        $isActive = blank($livewireProperty) || (strval($tabs->getLivewire()->{$livewireProperty}) === strval($key));

        $attributes = (new FilamentComponentAttributeBag)
            ->merge([
                'aria-labelledby' => e($this->getTabId()),
                'id' => e($this->getPanelId()),
                'role' => 'tabpanel',
                'tabindex' => 0,
                'wire:key' => ($this->getLivewireKey() ?? $this->getTabId()) . '.container',
                'x-show' => $this->getTabVisibilityJs(),
                'x-bind:class' => "{ 'fi-active': isTabSelected(" . Js::from($key) . ') }',
                'x-on:expand' => 'revealTab(' . Js::from($key) . ')',
                'x-data' => 'filamentSchemaComponent(' . Js::from($this->getAlpineScopeConfiguration()) . ')',
            ], escape: false)
            ->merge($this->getExtraAttributes(), escape: false)
            ->class(['fi-sc-tabs-tab']);

        ob_start(); ?>

        <div <?= $attributes->toHtml() ?>>
            <?= $isActive ? $this->getChildSchema()->toHtml() : '' ?>
        </div>

        <?php return ob_get_clean();
    }

    /**
     * Props for a JavaScript front end: what the tab's header button shows (as `Tabs::toEmbeddedHtml()`
     * renders it) and the ids that link it to its panel.
     *
     * @return array<string, mixed>
     */
    protected function getFrontendProps(): array
    {
        /** @var Tabs $tabs */
        $tabs = $this->getContainer()->getParentComponent();
        $key = strval($this->getKey(isAbsolute: false));
        $livewire = $this->getLivewire();

        $isBadgeLazyLoaded = $this->isBadgeLazyLoaded();
        $badge = $isBadgeLazyLoaded ? null : $this->getBadge();
        $badgeIconPosition = $isBadgeLazyLoaded ? null : $this->getBadgeIconPosition($badge);
        $iconPosition = $this->getIconPosition();

        return [
            'tabKey' => $key,
            'tabId' => $this->getTabId(),
            'panelId' => $this->getPanelId(),
            'label' => Frontend::text($this->getLabel() ?? (filled($tabs->getLivewireProperty()) && method_exists($livewire, 'generateTabLabel') ? $livewire->generateTabLabel($key) : null)),
            'icon' => Frontend::icon($this->getIcon()),
            'iconPosition' => $iconPosition->value,
            'badge' => Frontend::text($badge),
            'badgeAttributes' => filled($badge) ? Frontend::attributes((new FilamentComponentAttributeBag)->class(['fi-badge', 'fi-size-sm'])->color(BadgeComponent::class, $this->getBadgeColor($badge) ?? 'primary')) : null,
            'badgeIcon' => filled($badge) ? Frontend::icon($this->getBadgeIcon($badge), size: IconSize::Small) : null,
            'badgeIconPosition' => $badgeIconPosition instanceof IconPosition ? $badgeIconPosition->value : ($badgeIconPosition ?? IconPosition::Before->value),
            'badgeTooltip' => filled($badge) ? Frontend::text($this->getBadgeTooltip($badge)) : null,
            'isBadgeLazyLoaded' => $isBadgeLazyLoaded,
            'isActive' => $this->isActiveForFrontend(),
        ];
    }

    /**
     * Whether the tab's content is rendered: always, unless its tabs follow a Livewire property, in which
     * case only the selected tab's content is (as in `toEmbeddedHtml()`).
     */
    protected function isActiveForFrontend(): bool
    {
        /** @var Tabs $tabs */
        $tabs = $this->getContainer()->getParentComponent();
        $livewireProperty = $tabs->getLivewireProperty();

        return blank($livewireProperty) || (strval($tabs->getLivewire()->{$livewireProperty}) === strval($this->getKey(isAbsolute: false)));
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    protected function getFrontendChildSchemas(): array
    {
        if (! $this->isActiveForFrontend()) {
            return [];
        }

        return parent::getFrontendChildSchemas();
    }

    public function excludeQueryWhenResolvingRecord(bool | Closure $condition = true): static
    {
        // Security: Do NOT use this on tabs that enforce authorization
        // scopes (e.g. restricting records by tenant or user ownership).
        // Excluding the query allows direct URL access to records
        // that the tab's scope would otherwise prevent.

        $this->shouldExcludeQueryWhenResolvingRecord = $condition;

        return $this;
    }

    public function shouldExcludeQueryWhenResolvingRecord(): bool
    {
        return (bool) $this->evaluate($this->shouldExcludeQueryWhenResolvingRecord);
    }
}
