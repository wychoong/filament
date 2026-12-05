<?php

namespace Filament\Actions\Concerns;

use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Schemas\Schema;
use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\IconSize;
use Filament\Support\Enums\Size;
use Filament\Support\Enums\SlideOverPosition;
use Filament\Support\Enums\Width;
use Filament\Support\Frontend\Frontend;
use Filament\Support\Icons\Heroicon;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Support\View\Components\BadgeComponent;
use Filament\Support\View\Components\ButtonComponent;
use Filament\Support\View\Components\DropdownComponent\ItemComponent as DropdownItemComponent;
use Filament\Support\View\Components\DropdownComponent\ItemComponent\IconComponent as DropdownItemIconComponent;
use Filament\Support\View\Components\IconButtonComponent;
use Filament\Support\View\Components\LinkComponent;
use Filament\Support\View\Components\ModalComponent\IconComponent as ModalIconComponent;
use Filament\Support\View\SupportIconAlias;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Contracts\View\View;

/**
 * Turns an action into the plain array a JavaScript front end renders as a button, link, icon button or
 * badge, with the same classes as the Blade output.
 *
 * What a click does is sent as data: a URL to open, a form to submit, or the name of a page method to
 * call (`action('createAnother')`), or the name, arguments and context to mount it with through the
 * page's action endpoint (for actions that open a modal or run a closure).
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
        $iconAttributes = ($view === 'grouped')
            ? (new FilamentComponentAttributeBag)->color(DropdownItemIconComponent::class, $this->getColor() ?? 'gray')
            : null;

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
            'icon' => Frontend::icon($this->getIcon(default: match (true) {
                $view === 'grouped' => $this->getGroupedIcon(),
                (bool) $this->getTable() => $this->getTableIcon(),
                default => null,
            }), size: $iconSize ?? IconSize::Medium),
            'iconClass' => $iconAttributes?->get('class'),
            'iconSize' => $iconSize?->value,
            'iconPosition' => $this->getIconPosition()->value,
            'badge' => Frontend::text($badge = $this->getBadge()),
            'badgeClass' => filled($badge) ? (new FilamentComponentAttributeBag)->color(BadgeComponent::class, $this->getBadgeColor($badge) ?? 'primary')->class(['fi-badge', 'fi-size-xs'])->get('class') : null,
            'isDisabled' => $isDisabled,
            'url' => $isDisabled ? null : $url,
            'shouldOpenUrlInNewTab' => filled($url) && $this->shouldOpenUrlInNewTab(),
            'shouldPostToUrl' => filled($url) && $this->shouldPostToUrl(),
            'submit' => $this->canSubmitForm() ? $this->getFormToSubmit() : null,
            'formId' => $this->getFormId(),
            'method' => $this->getFrontendMethod(),
            'mount' => $this->getFrontendMount(),
            'callsMountedAction' => $this->callsMountedActionFromFrontend(),
            'arguments' => $this->callsMountedActionFromFrontend() ? Frontend::value($this->getArguments()) : null,
            'closesModal' => $this->shouldClose(),
            'opensModal' => $this->shouldOpenModal(checkForSchemaUsing: fn (): bool => ($this->schema !== null) || ($this->getHasActionsLivewire()?->getDefaultActionSchemaResolver($this) !== null)),
            'jsClickHandler' => $this->getCustomAlpineClickHandler(),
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
        if ((! $this->isLivewireClickHandlerEnabled()) || $this->canSubmitForm() || $this->callsMountedActionFromFrontend()) {
            return null;
        }

        return is_string($this->action) ? $this->action : null;
    }

    /**
     * Whether a click runs the action whose modal this action is in, such as a modal's submit button
     * when the modal has no form wrapper, or an action that calls its parent action.
     */
    #[Unexposed]
    public function callsMountedActionFromFrontend(): bool
    {
        if ((! $this->isLivewireClickHandlerEnabled()) || $this->canSubmitForm()) {
            return false;
        }

        if (filled($this->getParentActionCallLivewireClickHandler())) {
            return true;
        }

        return is_string($this->action) && in_array($this->action, ['callMountedAction', $this->getLivewireCallMountedActionName()], strict: true);
    }

    /**
     * The name, arguments and context a click mounts the action with, through the page's action endpoint,
     * where Livewire would call `mountAction()`. `null` when a click does something else.
     *
     * @return array{name: string, arguments: array<string, mixed>, context: array<string, mixed>} | null
     */
    #[Unexposed]
    public function getFrontendMount(): ?array
    {
        if (
            (! $this->isLivewireClickHandlerEnabled()) ||
            $this->isDisabled() ||
            is_string($this->action) ||
            $this->shouldClose() ||
            $this->canSubmitForm() ||
            filled($this->getEvent()) ||
            filled($this->getParentActionCallLivewireClickHandler()) ||
            filled($this->getCustomAlpineClickHandler()) ||
            filled($this->getUrl())
        ) {
            return null;
        }

        return [
            'name' => $this->getName(),
            'arguments' => Frontend::value($this->getInvokedArguments() ?? []),
            'context' => Frontend::value($this->getContext()),
        ];
    }

    /**
     * The modal of a mounted action, with the same structure as the `filament::components.modal` Blade
     * component renders for it. The schema is built by the page, which owns the mounted action's data.
     *
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function toFrontendModalArray(?Schema $schema = null): array
    {
        // The same defaults as the `filament::components.modal` Blade component.
        $width = $this->getModalWidth();
        $width = is_string($width) ? (Width::tryFrom($width) ?? $width) : $width;
        $alignment = $this->getModalAlignment();
        $alignment = is_string($alignment) ? (Alignment::tryFrom($alignment) ?? $alignment) : $alignment;
        $footerActionsAlignment = $this->getModalFooterActionsAlignment() ?? Alignment::Start;
        $footerActionsAlignment = is_string($footerActionsAlignment) ? (Alignment::tryFrom($footerActionsAlignment) ?? $footerActionsAlignment) : $footerActionsAlignment;
        $iconColorAttributes = (new FilamentComponentAttributeBag)->color(ModalIconComponent::class, $this->getModalIconColor())->class(['fi-modal-icon-bg']);
        $isClickThrough = $this->isModalClickThrough();

        return [
            'name' => $this->getName(),
            'nestingIndex' => $this->getNestingIndex(),
            'isAlert' => $this->isConfirmationRequired(),
            'heading' => Frontend::text($this->getModalHeading()),
            'description' => Frontend::text($this->getModalDescription()),
            'eyebrow' => Frontend::text($this->getModalEyebrow()),
            'icon' => Frontend::icon($this->getModalIcon(), size: IconSize::Large),
            'iconAttributes' => ['class' => $iconColorAttributes->get('class'), 'style' => $iconColorAttributes->get('style')],
            'alignment' => ($alignment instanceof Alignment) ? $alignment->value : null,
            'widthClass' => ($width instanceof Width) ? "fi-width-{$width->value}" : $width,
            'isWidthScreen' => $width === Width::Screen,
            'isSlideOver' => $this->isModalSlideOver(),
            'slideOverPosition' => ($this->getModalSlideOverPosition() ?? SlideOverPosition::End)->value,
            'isHeaderSticky' => $this->isModalHeaderSticky(),
            'isFooterSticky' => $this->isModalFooterSticky(),
            'isClickThrough' => $isClickThrough,
            'isAutofocused' => $this->isModalAutofocused(),
            'hasCloseButton' => $this->hasModalCloseButton(),
            'isClosedByClickingAway' => (! $isClickThrough) && $this->isModalClosedByClickingAway(),
            'isClosedByEscaping' => $this->isModalClosedByEscaping(),
            'closeButtonLabel' => __('filament::components/modal.actions.close.label'),
            'closeButtonIcon' => Frontend::icon(Heroicon::OutlinedXMark, SupportIconAlias::MODAL_CLOSE_BUTTON, IconSize::Large),
            'closeButtonClass' => (new FilamentComponentAttributeBag)->class(['fi-icon-btn', 'fi-size-md', 'fi-modal-close-btn'])->color(IconButtonComponent::class, 'gray')->get('class'),
            'hasFormWrapper' => $this->hasFormWrapper(),
            'content' => $this->getFrontendModalContent($this->getModalContent()),
            'contentFooter' => $this->getFrontendModalContent($this->getModalContentFooter()),
            'schema' => $schema?->toFrontendArray(),
            'footerActions' => collect($this->getVisibleModalFooterActions())
                ->map(fn (Action | ActionGroup $action): array => $action->toFrontendArray())
                ->values()
                ->all(),
            'footerActionsAlignment' => ($footerActionsAlignment instanceof Alignment) ? $footerActionsAlignment->value : null,
            'cancelParentActionsOnClose' => $this->getParentActionsToCancelOnClose(),
        ];
    }

    /**
     * Modal content given as `Htmlable` is sent as HTML. A Blade view is sent by name, and the front end
     * shows the "not available" placeholder for it, as for any component with only a Blade view.
     *
     * @return array{html: string} | array{view: string} | null
     */
    protected function getFrontendModalContent(View | Htmlable | null $content): ?array
    {
        if ($content === null) {
            return null;
        }

        if ($content instanceof View) {
            return ['view' => $content->name()];
        }

        return ['html' => $content->toHtml()];
    }

    protected function getFrontendView(): string
    {
        return match (true) {
            $this->getView() === static::GROUPED_VIEW => 'grouped',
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
            'grouped' => $attributes
                ->class(['fi-ac-grouped-action', 'fi-dropdown-list-item', 'fi-disabled' => $isDisabled])
                ->color(DropdownItemComponent::class, $this->getColor() ?? 'gray'),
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
