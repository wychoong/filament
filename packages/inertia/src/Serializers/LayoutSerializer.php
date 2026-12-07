<?php

namespace Filament\Inertia\Serializers;

use Filament\Actions\Action;
use Filament\Enums\UserMenuPosition;
use Filament\Facades\Filament;
use Filament\Inertia\Hosts\HostLifecycle;
use Filament\Navigation\NavigationGroup;
use Filament\Navigation\NavigationItem;
use Filament\Panel;
use Filament\Support\Enums\Width;
use Filament\Support\Frontend\Frontend;
use Filament\Support\Icons\Heroicon;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Support\View\Components\BadgeComponent;
use Filament\View\PanelsIconAlias;
use Illuminate\Support\Str;

/**
 * The panel's layout for an authenticated user: the sidebar navigation, the topbar with its user menu
 * and theme switcher, and the main content width, with the data the Blade layout renders them from.
 */
class LayoutSerializer
{
    /**
     * @return array<string, mixed> | null
     */
    public function serialize(): ?array
    {
        $panel = Filament::getCurrentOrDefaultPanel();
        $user = Filament::auth()->user();

        if (! $user) {
            return null;
        }

        $maxContentWidth = $panel->getMaxContentWidth() ?? Width::SevenExtraLarge;

        if (is_string($maxContentWidth)) {
            $maxContentWidth = Width::tryFrom($maxContentWidth) ?? $maxContentWidth;
        }

        $userName = Filament::getUserName($user);

        return [
            'homeUrl' => Filament::getHomeUrl() ?? Filament::getUrl(),
            'brandName' => Frontend::text($panel->getBrandName()),
            'hasNavigation' => $panel->hasNavigation(),
            'hasTopbar' => $panel->hasTopbar(),
            'maxContentWidthClass' => ($maxContentWidth instanceof Width) ? "fi-width-{$maxContentWidth->value}" : $maxContentWidth,
            'navigation' => $panel->hasNavigation() ? $this->getNavigation() : [],
            'navigationLabel' => __('filament-panels::layout.navigation.label'),
            'topbarLabel' => __('filament-panels::layout.topbar.label'),
            'skipToContentLabel' => __('filament-panels::layout.skip_to_content.label'),
            'sidebarExpandLabel' => __('filament-panels::layout.actions.sidebar.expand.label'),
            'sidebarCollapseLabel' => __('filament-panels::layout.actions.sidebar.collapse.label'),
            'user' => [
                'name' => $userName,
                'avatarUrl' => Filament::getUserAvatarUrl($user),
                'avatarAlt' => __('filament-panels::layout.avatar.alt', ['name' => $userName]),
            ],
            'userMenu' => $panel->hasUserMenu() ? $this->getUserMenu($panel) : null,
            'icons' => [
                'sidebarOpen' => Frontend::icon(Heroicon::OutlinedBars3, PanelsIconAlias::TOPBAR_OPEN_SIDEBAR_BUTTON),
                'sidebarClose' => Frontend::icon(Heroicon::OutlinedXMark, PanelsIconAlias::TOPBAR_CLOSE_SIDEBAR_BUTTON),
                'groupCollapse' => Frontend::icon(Heroicon::ChevronUp, PanelsIconAlias::SIDEBAR_GROUP_COLLAPSE_BUTTON),
            ],
            'globalSearch' => app(GlobalSearchSerializer::class)->serialize($panel),
            'databaseNotifications' => app(DatabaseNotificationsSerializer::class)->serialize($panel),
        ];
    }

    /**
     * @return array<array<string, mixed>>
     */
    protected function getNavigation(): array
    {
        return $this->serializeNavigationGroups(Filament::getNavigation());
    }

    /**
     * Navigation groups (the panel's, or a page's sub-navigation) with their visible items.
     *
     * @param  array<NavigationGroup>  $groups
     * @return array<array<string, mixed>>
     */
    public function serializeNavigationGroups(array $groups): array
    {
        return collect($groups)
            ->map(fn (NavigationGroup $group): array => [
                'key' => Str::slug(strip_tags((string) $group->getLabel())) ?: 'default',
                'label' => Frontend::text($group->getLabel()),
                'icon' => Frontend::icon($group->getIcon()),
                'isActive' => $group->isActive(),
                'isCollapsible' => $group->isCollapsible(),
                'isCollapsed' => $group->isCollapsed(),
                'items' => collect($group->getItems())
                    ->filter(fn (NavigationItem $item): bool => $item->isVisible())
                    ->map(fn (NavigationItem $item): array => $this->getNavigationItem($item))
                    ->values()
                    ->all(),
            ])
            ->filter(fn (array $group): bool => filled($group['items']))
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    protected function getNavigationItem(NavigationItem $item): array
    {
        $isActive = $item->isActive();
        $badge = $item->getBadge();

        return [
            'label' => Frontend::text($item->getLabel()),
            'url' => $item->getUrl(),
            'icon' => Frontend::icon(($isActive ? $item->getActiveIcon() : null) ?? $item->getIcon()),
            'isActive' => $isActive,
            'shouldOpenUrlInNewTab' => $item->shouldOpenUrlInNewTab(),
            'badge' => $badge,
            'badgeClass' => filled($badge)
                ? (new FilamentComponentAttributeBag)->color(BadgeComponent::class, $item->getBadgeColor($badge) ?? 'primary')->class(['fi-badge', 'fi-size-sm'])->get('class')
                : null,
        ];
    }

    /**
     * The user menu's items, before and after the theme switcher, as the Blade user menu groups them.
     *
     * @return array<string, mixed>
     */
    protected function getUserMenu(Panel $panel): array
    {
        $host = app(HostLifecycle::class)->getHost();

        $items = collect($panel->getUserMenuItems())
            ->map(function (Action $action) use ($host): array {
                $action->defaultView($action::GROUPED_VIEW);

                if ($host && method_exists($host, 'cacheAction') && (! $action->getLivewire())) {
                    $action->livewire($host);
                }

                $node = $action->toFrontendArray();

                // The page resolves the action from the user menu when the browser opens or runs it.
                if ($node['mount'] !== null) {
                    $node['mount']['context'] = [...$node['mount']['context'], 'userMenu' => true];
                }

                return [
                    ...$node,
                    'isBeforeThemeSwitcher' => $action->getSort() < 0,
                ];
            })
            ->values();

        $userName = Filament::getUserName(Filament::auth()->user());

        return [
            // In the sidebar (the default without a top bar) the trigger shows the user's name and a chevron, and the
            // menu opens above it (`user-menu`).
            'position' => ($panel->getUserMenuPosition() === UserMenuPosition::Sidebar) ? 'sidebar' : 'topbar',
            'label' => __('filament-panels::layout.actions.open_user_menu.label'),
            'triggerLabel' => filled($userName) ? $userName : __('filament-panels::layout.actions.open_user_menu.label'),
            'icons' => [
                'toggle' => Frontend::icon(Heroicon::ChevronUp, PanelsIconAlias::USER_MENU_TOGGLE_BUTTON),
            ],
            'itemsBeforeThemeSwitcher' => $items->where('isBeforeThemeSwitcher', true)->values()->all(),
            'itemsAfterThemeSwitcher' => $items->where('isBeforeThemeSwitcher', false)->values()->all(),
            'themeSwitcher' => ($panel->hasDarkMode() && (! $panel->isDarkModeForced()) && $panel->hasThemeSwitcher()) ? [
                'label' => __('filament-panels::layout.actions.theme_switcher.label'),
                'defaultTheme' => $panel->getDefaultThemeMode()->value,
                'themes' => [
                    ['theme' => 'light', 'label' => __('filament-panels::layout.actions.theme_switcher.light.label'), 'icon' => Frontend::icon(Heroicon::Sun, PanelsIconAlias::THEME_SWITCHER_LIGHT_BUTTON)],
                    ['theme' => 'dark', 'label' => __('filament-panels::layout.actions.theme_switcher.dark.label'), 'icon' => Frontend::icon(Heroicon::Moon, PanelsIconAlias::THEME_SWITCHER_DARK_BUTTON)],
                    ['theme' => 'system', 'label' => __('filament-panels::layout.actions.theme_switcher.system.label'), 'icon' => Frontend::icon(Heroicon::ComputerDesktop, PanelsIconAlias::THEME_SWITCHER_SYSTEM_BUTTON)],
                ],
            ] : null,
        ];
    }
}
