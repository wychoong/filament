<?php

namespace Filament\Actions\Concerns;

use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Enums\IconSize;
use Filament\Support\Enums\Size;
use Filament\Support\Frontend\Frontend;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Support\View\Components\BadgeComponent;
use Filament\Support\View\Components\ButtonComponent;
use Filament\Support\View\Components\IconButtonComponent;
use Filament\Support\View\Components\LinkComponent;

/**
 * Turns an action into the plain array a JavaScript front end renders as a button, link, icon button or
 * badge, with the same classes as the Blade output.
 *
 * What a click does is sent as data: a URL to open, a form to submit, or the name of a page method to
 * call (`action('createAnother')`). Actions that open a modal or run a closure need the action endpoint.
 */
trait SerializesToFrontend
{
    /**
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function toFrontendArray(): array
    {
        $isDisabled = $this->isDisabled();
        $url = $this->getUrl();
        $view = $this->getFrontendView();
        $size = $this->getSize();

        if (! $size instanceof Size) {
            $size = filled($size) ? (Size::tryFrom($size) ?? $size) : Size::Medium;
        }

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

        $attributes = $this->getFrontendAttributes($view, $size, $isDisabled);

        return [
            'type' => $this->getView(),
            'kind' => 'action',
            'key' => $this->getName(),
            'name' => $this->getName(),
            'view' => $view,
            'label' => Frontend::text($this->getLabel()),
            'isLabelHidden' => $this->isLabelHidden(),
            'attributes' => [
                'class' => $attributes->get('class'),
                'style' => $attributes->get('style'),
            ],
            'icon' => Frontend::icon($this->getIcon(default: $this->getTable() ? $this->getTableIcon() : null), size: $iconSize ?? IconSize::Medium),
            'iconSize' => $iconSize?->value,
            'iconPosition' => $this->getIconPosition()->value,
            'badge' => Frontend::text($badge = $this->getBadge()),
            'badgeClass' => filled($badge) ? (new FilamentComponentAttributeBag)->color(BadgeComponent::class, $this->getBadgeColor($badge) ?? 'primary')->class(['fi-badge', 'fi-size-xs'])->get('class') : null,
            'isDisabled' => $isDisabled,
            'url' => $isDisabled ? null : $url,
            'shouldOpenUrlInNewTab' => filled($url) && $this->shouldOpenUrlInNewTab(),
            'submit' => $this->canSubmitForm() ? $this->getFormToSubmit() : null,
            'formId' => $this->getFormId(),
            'method' => $this->getFrontendMethod(),
            'jsClickHandler' => $this->getAlpineClickHandler(),
            'keyBindings' => $this->getKeyBindings() ?? [],
            'tooltip' => Frontend::text($this->getTooltip()),
        ];
    }

    /**
     * The name of the page method a click calls, for an action defined as `action('methodName')`.
     */
    #[Unexposed]
    public function getFrontendMethod(): ?string
    {
        if ((! $this->isLivewireClickHandlerEnabled()) || $this->canSubmitForm()) {
            return null;
        }

        return is_string($this->action) ? $this->action : null;
    }

    protected function getFrontendView(): string
    {
        return match (true) {
            $this->isLink() => 'link',
            $this->isIconButton() => 'icon-button',
            $this->isBadge() => 'badge',
            default => 'button',
        };
    }

    protected function getFrontendAttributes(string $view, Size | string $size, bool $isDisabled): FilamentComponentAttributeBag
    {
        $sizeClass = ($size instanceof Size) ? "fi-size-{$size->value}" : $size;

        $attributes = (new FilamentComponentAttributeBag)->merge($this->getExtraAttributes(), escape: false);
        $color = $this->getColor() ?? 'primary';

        return match ($view) {
            'link' => $attributes
                ->class(['fi-ac-link-action', 'fi-link', 'fi-disabled' => $isDisabled, $sizeClass])
                ->color(LinkComponent::class, $color),
            'icon-button' => $attributes
                ->class(['fi-ac-icon-btn-action', 'fi-icon-btn', 'fi-disabled' => $isDisabled, $sizeClass])
                ->color(IconButtonComponent::class, $color),
            'badge' => $attributes
                ->class(['fi-ac-badge-action', 'fi-badge', 'fi-disabled' => $isDisabled, $sizeClass])
                ->color(BadgeComponent::class, $color),
            default => $attributes
                ->class([
                    'fi-ac-btn-action',
                    'fi-btn',
                    'fi-disabled' => $isDisabled,
                    'fi-outlined' => $isOutlined = $this->isOutlined(),
                    $sizeClass,
                ])
                ->color(ButtonComponent::make($isOutlined), $color),
        };
    }
}
