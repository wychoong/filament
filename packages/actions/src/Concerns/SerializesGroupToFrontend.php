<?php

namespace Filament\Actions\Concerns;

use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Enums\IconSize;
use Filament\Support\Enums\Size;
use Filament\Support\Enums\Width;
use Filament\Support\Frontend\Frontend;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Support\View\Components\BadgeComponent;
use Filament\Support\View\Components\ButtonComponent;
use Filament\Support\View\Components\DropdownComponent\ItemComponent as DropdownItemComponent;
use Filament\Support\View\Components\DropdownComponent\ItemComponent\IconComponent as DropdownItemIconComponent;
use Filament\Support\View\Components\IconButtonComponent;
use Filament\Support\View\Components\LinkComponent;

/**
 * Turns an action group into the plain array a JavaScript front end renders: a dropdown (its trigger,
 * with the same classes as the Blade trigger, and its lists of actions, as `toEmbeddedHtml()` splits
 * them), a button group, or its actions side by side when it has no dropdown.
 *
 * Its `type` is the trigger's view, the name the trigger renders with in Blade, and `kind: 'group'`
 * tells it from an action rendered with the same view. Each action is serialised by
 * `Action::toFrontendArray()`, so a click on one is identified by its own name and context, as when it
 * is not in a group.
 */
trait SerializesGroupToFrontend
{
    /**
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function toFrontendArray(): array
    {
        if ($this->isButtonGroup()) {
            return [
                'type' => static::BUTTON_GROUP_VIEW,
                'kind' => 'group',
                'key' => $this->getFrontendKey(),
                'layout' => 'buttonGroup',
                'actions' => $this->getFrontendActions($this->getActions()),
            ];
        }

        if (! $this->hasDropdown()) {
            return [
                'type' => $this->getTriggerView(),
                'kind' => 'group',
                'key' => $this->getFrontendKey(),
                'layout' => 'inline',
                'actions' => $this->getFrontendActions($this->getActions()),
            ];
        }

        $lists = [];
        $singleActions = [];

        foreach ($this->getActions() as $action) {
            if ($action->isHidden()) {
                continue;
            }

            if (($action instanceof ActionGroup) && (! $action->hasDropdown())) {
                if (count($singleActions)) {
                    $lists[] = $singleActions;
                    $singleActions = [];
                }

                $lists[] = $action->getActions();
            } else {
                $singleActions[] = $action;
            }
        }

        if (count($singleActions)) {
            $lists[] = $singleActions;
        }

        $maxHeight = $this->getDropdownMaxHeight();
        $width = $this->getDropdownWidth();

        return [
            'type' => $this->getTriggerView(),
            'kind' => 'group',
            'key' => $this->getFrontendKey(),
            'layout' => 'dropdown',
            'trigger' => $this->getFrontendTrigger(),
            'dropdown' => [
                'class' => $this->getExtraDropdownAttributeBag()->class(['fi-dropdown'])->get('class'),
                'panelClass' => (new FilamentComponentAttributeBag)->class([
                    'fi-dropdown-panel',
                    ($width instanceof Width) ? "fi-width-{$width->value}" : (is_string($width) ? $width : ''),
                    'fi-scrollable' => $maxHeight,
                ])->get('class'),
                'maxHeight' => $maxHeight,
                'placement' => $this->getDropdownPlacement() ?? 'bottom-start',
                'offset' => $this->getDropdownOffset() ?? 8,
                'shouldFlip' => $this->hasDropdownFlip(),
            ],
            'lists' => array_values(array_filter(array_map(
                fn (array $actions): array => $this->getFrontendActions($actions),
                $lists,
            ))),
        ];
    }

    /**
     * @param  array<Action | ActionGroup>  $actions
     * @return array<array<string, mixed>>
     */
    protected function getFrontendActions(array $actions): array
    {
        return collect($actions)
            ->filter(fn (Action | ActionGroup $action): bool => $action->isVisible())
            ->map(fn (Action | ActionGroup $action): array => $action->toFrontendArray())
            ->values()
            ->all();
    }

    protected function getFrontendKey(): string
    {
        return 'group:' . implode(',', array_keys($this->getFlatActions()));
    }

    /**
     * The trigger, in the shape of a serialised action, so the front end renders it with its action
     * component. A click toggles the dropdown, so it carries no click behaviour of its own.
     *
     * @return array<string, mixed>
     */
    protected function getFrontendTrigger(): array
    {
        $view = match ($this->getTriggerView()) {
            static::BADGE_VIEW => 'badge',
            static::BUTTON_VIEW => 'button',
            static::GROUPED_VIEW => 'grouped',
            static::LINK_VIEW => 'link',
            default => 'icon-button',
        };

        $size = $this->getSize();

        if (! $size instanceof Size) {
            $size = filled($size) ? (Size::tryFrom($size) ?? $size) : Size::Medium;
        }

        $sizeClass = ($size instanceof Size) ? "fi-size-{$size->value}" : $size;

        $iconSize = $this->getIconSize();

        if (filled($iconSize) && (! $iconSize instanceof IconSize)) {
            $iconSize = IconSize::tryFrom($iconSize);
        }

        $iconSize ??= match ($view) {
            'icon-button' => match ($size) {
                Size::ExtraSmall => IconSize::Small,
                Size::Large, Size::ExtraLarge => IconSize::Large,
                default => null,
            },
            default => match ($size) {
                Size::ExtraSmall, Size::Small => IconSize::Small,
                default => null,
            },
        };

        $attributes = (new FilamentComponentAttributeBag)->merge($this->getExtraAttributes(), escape: false);
        $color = $this->getColor();

        $attributes = match ($view) {
            'badge' => $attributes
                ->class(['fi-ac-badge-group', 'fi-badge', $sizeClass])
                ->color(BadgeComponent::class, $color ?? 'primary'),
            'button' => $attributes
                ->class(['fi-ac-btn-group', 'fi-btn', 'fi-outlined' => $isOutlined = $this->isOutlined(), $sizeClass])
                ->color(ButtonComponent::make($isOutlined), $color ?? 'primary'),
            'grouped' => $attributes
                ->class(['fi-ac-grouped-group', 'fi-dropdown-list-item'])
                ->color(DropdownItemComponent::class, $color ?? 'gray'),
            'link' => $attributes
                ->class(['fi-ac-link-group', 'fi-link', $sizeClass])
                ->color(LinkComponent::class, $color ?? 'primary'),
            default => $attributes
                ->class(['fi-ac-icon-btn-group', 'fi-icon-btn', $sizeClass])
                ->color(IconButtonComponent::class, $color ?? 'gray'),
        };

        $badge = $this->getBadge();

        return [
            'type' => $this->getTriggerView(),
            'kind' => 'action',
            'key' => $this->getFrontendKey() . ':trigger',
            'name' => null,
            'view' => $view,
            'label' => Frontend::text($this->getLabel()),
            'isLabelHidden' => ($view === 'icon-button') || $this->isLabelHidden(),
            'attributes' => [
                'class' => $attributes->get('class'),
                'style' => $attributes->get('style'),
            ],
            'icon' => Frontend::icon($this->getIcon(), size: $iconSize ?? IconSize::Medium),
            'iconClass' => ($view === 'grouped') ? (new FilamentComponentAttributeBag)->color(DropdownItemIconComponent::class, $color ?? 'gray')->get('class') : null,
            'iconSize' => $iconSize?->value,
            'iconPosition' => $this->getIconPosition()->value,
            'badge' => Frontend::text($badge),
            'badgeClass' => filled($badge) ? (new FilamentComponentAttributeBag)->color(BadgeComponent::class, $this->getBadgeColor($badge) ?? 'primary')->class(['fi-badge', 'fi-size-xs'])->get('class') : null,
            'isDisabled' => false,
            'url' => null,
            'shouldOpenUrlInNewTab' => false,
            'shouldPostToUrl' => false,
            'submit' => null,
            'formId' => null,
            'method' => null,
            'mount' => null,
            'callsMountedAction' => false,
            'arguments' => null,
            'closesModal' => false,
            'opensModal' => false,
            'jsClickHandler' => null,
            'keyBindings' => [],
            'tooltip' => Frontend::text($this->getTooltip()),
        ];
    }
}
