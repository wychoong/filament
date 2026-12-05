<?php

namespace Filament\Tables\Columns;

use Closure;
use Filament\Forms\Components\RichEditor\RichContentAttribute;
use Filament\Support\Components\Contracts\HasEmbeddedView;
use Filament\Support\Concerns\CanBeCopied;
use Filament\Support\Concerns\CanWrap;
use Filament\Support\Concerns\HasFontFamily;
use Filament\Support\Concerns\HasLineClamp;
use Filament\Support\Concerns\HasWeight;
use Filament\Support\Contracts\HasIcon as HasIconInterface;
use Filament\Support\Enums\Alignment;
use Filament\Support\Enums\FontFamily;
use Filament\Support\Enums\FontWeight;
use Filament\Support\Enums\IconPosition;
use Filament\Support\Enums\IconSize;
use Filament\Support\Enums\TextSize;
use Filament\Support\Facades\FilamentColor;
use Filament\Support\Frontend\Frontend;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Support\View\Components\BadgeComponent;
use Filament\Tables\Contracts\HasTable;
use Filament\Tables\View\Components\Columns\TextColumnComponent\ItemComponent;
use Filament\Tables\View\Components\Columns\TextColumnComponent\ItemComponent\IconComponent;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Js;
use Illuminate\View\ComponentAttributeBag;
use stdClass;

use function Filament\Support\generate_href_html;
use function Filament\Support\generate_icon_html;

class TextColumn extends Column implements HasEmbeddedView
{
    use CanBeCopied;
    use CanWrap;
    use Concerns\CanFormatState;
    use Concerns\HasColor;
    use Concerns\HasDescription;
    use Concerns\HasIcon;
    use Concerns\HasIconColor;
    use HasFontFamily;
    use HasLineClamp;
    use HasWeight;

    protected bool | Closure $isBadge = false;

    protected bool | Closure $isBulleted = false;

    protected bool | Closure $isListWithLineBreaks = false;

    protected int | Closure | null $listLimit = null;

    protected TextSize | string | Closure | null $size = null;

    protected bool | Closure $isLimitedListExpandable = false;

    public function badge(bool | Closure $condition = true): static
    {
        $this->isBadge = $condition;

        return $this;
    }

    public function bulleted(bool | Closure $condition = true): static
    {
        $this->isBulleted = $condition;

        return $this;
    }

    public function listWithLineBreaks(bool | Closure $condition = true): static
    {
        $this->isListWithLineBreaks = $condition;

        return $this;
    }

    public function limitList(int | Closure | null $limit = 3): static
    {
        $this->listLimit = $limit;

        return $this;
    }

    public function rowIndex(bool $isFromZero = false): static
    {
        $this->state(static function (HasTable $livewire, stdClass $rowLoop) use ($isFromZero): string {
            $rowIndex = $rowLoop->{$isFromZero ? 'index' : 'iteration'};

            $recordsPerPage = $livewire->getTableRecordsPerPage();

            if (! is_numeric($recordsPerPage)) {
                return (string) $rowIndex;
            }

            return (string) ($rowIndex + ($recordsPerPage * ($livewire->getTablePage() - 1)));
        });

        return $this;
    }

    public function size(TextSize | string | Closure | null $size): static
    {
        $this->size = $size;

        return $this;
    }

    public function getSize(mixed $state, ?Model $relatedRecord = null): TextSize | string
    {
        $size = $this->evaluate($this->size, [
            'state' => $state,
            'relatedRecord' => $relatedRecord,
        ]);

        if (blank($size)) {
            return TextSize::Small;
        }

        if (is_string($size)) {
            $size = TextSize::tryFrom($size) ?? $size;
        }

        if ($size === 'base') {
            return TextSize::Medium;
        }

        return $size;
    }

    public function isBadge(): bool
    {
        return (bool) $this->evaluate($this->isBadge);
    }

    public function isBulleted(): bool
    {
        return (bool) $this->evaluate($this->isBulleted);
    }

    public function isListWithLineBreaks(): bool
    {
        return $this->evaluate($this->isListWithLineBreaks) || $this->isBulleted();
    }

    public function getListLimit(): ?int
    {
        return $this->evaluate($this->listLimit);
    }

    public function expandableLimitedList(bool | Closure $condition = true): static
    {
        $this->isLimitedListExpandable = $condition;

        return $this;
    }

    public function isLimitedListExpandable(): bool
    {
        return (bool) $this->evaluate($this->isLimitedListExpandable);
    }

    public function hasBulleted(): bool
    {
        return $this->isBulleted !== false;
    }

    public function hasListWithLineBreaks(): bool
    {
        return $this->isListWithLineBreaks !== false;
    }

    public function hasSize(): bool
    {
        return $this->size !== null;
    }

    /**
     * When adding a new property that affects the rendered cell HTML, add
     * a `has*()` predicate to the trait that owns the property and reference
     * it here.
     */
    protected function canRenderOptimized(mixed $state): bool
    {
        if (
            is_array($state) ||
            $state instanceof Collection ||
            $state instanceof Htmlable ||
            $state instanceof HasIconInterface
        ) {
            return false;
        }

        if (blank($state)) {
            return false;
        }

        return ! $this->hasBulleted()
            && ! $this->hasListWithLineBreaks()
            && ! $this->hasIcon()
            && ! $this->hasTooltip()
            && ! $this->hasCopyable()
            && ! $this->hasWeight()
            && ! $this->hasFontFamily()
            && ! $this->hasLineClamp()
            && ! $this->hasSize()
            && ! $this->hasDescription()
            && ! $this->hasWrap()
            && ! $this->hasExtraAttributes();
    }

    /**
     * @internal Never call or override this method. It is not part of the public API and may change in minor and patch releases.
     */
    protected function toOptimizedHtml(mixed $state, ?Model $relatedRecord = null): string
    {
        $formattedState = e($this->formatState($state, $relatedRecord));
        $url = $this->getUrl($state, $relatedRecord);

        if (filled($url)) {
            $formattedState = '<a ' . generate_href_html($url, $this->shouldOpenUrlInNewTab())->toHtml() . '>' . $formattedState . '</a>';
        }

        $isBadge = $this->isBadge();
        $color = $this->getColor($state, $relatedRecord);

        if ($isBadge) {
            $badgeColor = filled($color) ? $color : 'primary';

            if (is_array($badgeColor)) {
                $badgeStyle = implode('; ', FilamentColor::getComponentCustomStyles(BadgeComponent::class, $badgeColor));
                $formattedState = '<span class="fi-badge fi-size-sm fi-color" style="' . $badgeStyle . '">' . $formattedState . '</span>';
            } else {
                $badgeColorClasses = implode(' ', FilamentColor::getComponentClasses(BadgeComponent::class, $badgeColor));
                $formattedState = '<span class="fi-badge fi-size-sm ' . $badgeColorClasses . '">' . $formattedState . '</span>';
            }
        }

        $classString = $isBadge
            ? 'fi-ta-text fi-ta-text-item fi-ta-text-has-badges'
            : 'fi-ta-text fi-ta-text-item fi-size-sm';

        $styleString = '';

        if ((! $isBadge) && filled($color)) {
            if (is_array($color)) {
                $classString .= ' fi-color';
                $styleString = ' style="' . implode('; ', FilamentColor::getComponentCustomStyles(ItemComponent::class, $color)) . '"';
            } else {
                $classString .= ' ' . implode(' ', FilamentColor::getComponentClasses(ItemComponent::class, $color));
            }
        }

        if ($this->isInline()) {
            $classString .= ' fi-inline';
        }

        if ($this->isNumeric() || $this->isMoney()) {
            $classString .= ' fi-numeric';
        }

        $alignment = $this->getAlignment();

        if ($alignment instanceof Alignment) {
            $classString .= " fi-align-{$alignment->value}";
        } elseif (is_string($alignment) && $alignment !== '') {
            $classString .= ' ' . e($alignment);
        }

        return '<div class="' . $classString . '"' . $styleString . '>' . $formattedState . '</div>';
    }

    /**
     * The cell as data, built with the same steps and attribute helpers as `toEmbeddedHtml()`, so the React
     * component renders the same markup. `layout` names the branch of the embedded HTML: `single` (one item,
     * whose attributes are merged into the column's element), `block` (descriptions or a limited list around
     * the items) or `list` (a `<ul>` of items).
     *
     * @return array<string, mixed>
     */
    protected function getFrontendCellProps(): array
    {
        $state = $this->getState();

        $isBadge = $this->isBadge();
        $isListWithLineBreaks = $this->isListWithLineBreaks();
        $isLimitedListExpandable = $this->isLimitedListExpandable();

        if ($state instanceof Collection) {
            $state = $state->all();
        }

        $alignment = $this->getAlignment();

        $attributes = $this->getExtraAttributeBag()
            ->class([
                'fi-ta-text',
                'fi-inline' => $this->isInline(),
                'fi-numeric' => $this->isNumeric() || $this->isMoney(),
            ])
            ->class([
                ($alignment instanceof Alignment) ? "fi-align-{$alignment->value}" : (is_string($alignment) ? $alignment : ''),
            ]);

        $isEmpty = match (true) {
            $state instanceof RichContentAttribute => $state->isEmpty(),
            is_array($state) => collect($state)->every(static fn (mixed $stateItem): bool => ($stateItem instanceof RichContentAttribute) && $stateItem->isEmpty()),
            default => blank($state instanceof Htmlable ? $state->toHtml() : $state),
        };

        if ($isEmpty) {
            return [
                'isEmpty' => true,
                'attributes' => Frontend::attributes($attributes),
                'placeholder' => Frontend::text($this->getPlaceholder()),
                'emptyTooltip' => Frontend::text($this->getEmptyTooltip()),
            ];
        }

        $shouldOpenUrlInNewTab = $this->shouldOpenUrlInNewTab();

        /** @var array<mixed> $state */
        $state = Arr::wrap($state);
        $relatedRecords = $this->getRelatedRecordsForState($state);

        $stateCount = count($state);

        $listLimit = $this->getListLimit() ?? $stateCount;
        $stateOverListLimitCount = 0;

        if ($listLimit && ($stateCount > $listLimit)) {
            $stateOverListLimitCount = $stateCount - $listLimit;

            if (
                (! $isListWithLineBreaks) ||
                (! $isLimitedListExpandable)
            ) {
                $state = array_slice($state, 0, $listLimit);
                $relatedRecords = array_slice($relatedRecords, 0, $listLimit);
            }
        }

        // A list shown on one line is one item made of parts joined by commas. As in the embedded HTML, the
        // closures evaluated for that item receive the joined HTML of the parts as `$state`.
        $collapsedListParts = null;

        if (($stateCount > 1) && (! $isListWithLineBreaks) && (! $isBadge)) {
            $collapsedListParts = array_map(
                function (mixed $stateItem, ?Model $relatedRecord) use ($shouldOpenUrlInNewTab): array {
                    $formattedState = $this->formatState($stateItem, $relatedRecord);
                    $url = $this->getUrl($stateItem, $relatedRecord);

                    return [
                        'text' => Frontend::text($formattedState),
                        'url' => $url,
                        'shouldOpenUrlInNewTab' => filled($url) && $shouldOpenUrlInNewTab,
                        'html' => filled($url)
                            ? '<a ' . generate_href_html($url, $shouldOpenUrlInNewTab)->toHtml() . '>' . e($formattedState) . '</a>'
                            : e($formattedState),
                    ];
                },
                $state,
                $relatedRecords,
            );

            $state = [implode(', ', array_column($collapsedListParts, 'html'))];
            $relatedRecords = [null];
            $stateCount = 1;

            $collapsedListParts = array_map(fn (array $part): array => Arr::except($part, ['html']), $collapsedListParts);
        }

        $lineClamp = $this->getLineClamp();

        $attributes = $attributes
            ->class([
                'fi-ta-text-has-badges' => $isBadge,
                'fi-ta-text-has-line-clamp' => $lineClamp && (! $isBadge),
                'fi-wrapped' => $this->canWrap(),
            ]);

        $iconPosition = $this->getIconPosition();
        $isBulleted = $this->isBulleted();

        $getItem = function (mixed $stateItem, ?Model $relatedRecord) use ($collapsedListParts, $iconPosition, $isBadge, $lineClamp, $shouldOpenUrlInNewTab): array {
            $isCollapsedList = $collapsedListParts !== null;
            $formattedState = $isCollapsedList ? $stateItem : $this->formatState($stateItem, $relatedRecord);
            $color = $this->getColor($stateItem, $relatedRecord) ?? ($isBadge ? 'primary' : null);
            $iconColor = $this->getIconColor($stateItem, $relatedRecord);
            $size = $this->getSize($stateItem, $relatedRecord);
            $iconSize = match ($size) {
                TextSize::Medium => IconSize::Medium,
                TextSize::Large => IconSize::Large,
                default => IconSize::Small,
            };
            $icon = Frontend::icon($this->getIcon($stateItem, $relatedRecord), size: $iconSize);
            $isCopyable = $this->isCopyable($stateItem, $relatedRecord);
            $tooltip = $this->getTooltip($stateItem, $relatedRecord);
            $url = $isCollapsedList ? null : $this->getUrl($stateItem, $relatedRecord);

            $itemAttributes = (new FilamentComponentAttributeBag)
                ->class([
                    'fi-ta-text-item',
                    (($fontFamily = $this->getFontFamily($stateItem, $relatedRecord)) instanceof FontFamily) ? "fi-font-{$fontFamily->value}" : (is_string($fontFamily) ? $fontFamily : ''),
                ])
                ->when(
                    ! $isBadge,
                    fn (ComponentAttributeBag $attributes) => $attributes
                        ->class([
                            ($size instanceof TextSize) ? "fi-size-{$size->value}" : $size,
                            (($weight = $this->getWeight($stateItem, $relatedRecord)) instanceof FontWeight) ? "fi-font-{$weight->value}" : (is_string($weight) ? $weight : ''),
                        ])
                        ->when($lineClamp, fn (ComponentAttributeBag $attributes) => $attributes->style([
                            "--line-clamp: {$lineClamp}",
                        ]))
                        ->color(ItemComponent::class, $color)
                );

            $contentAttributes = ($isBadge || $isCopyable || filled($tooltip))
                ? (new FilamentComponentAttributeBag)
                    ->class([
                        'fi-copyable' => $isCopyable,
                    ])
                    ->when(
                        $isBadge,
                        fn (ComponentAttributeBag $attributes) => $attributes
                            ->class([
                                'fi-badge' => $isBadge,
                                ($size instanceof TextSize) ? "fi-size-{$size->value}" : $size,
                            ])
                            ->color(BadgeComponent::class, $color ?? 'primary'),
                    )
                : null;

            $plainFormattedState = match (true) {
                $formattedState instanceof Htmlable => html_entity_decode(strip_tags($formattedState->toHtml()), ENT_QUOTES | ENT_HTML5),
                $isCollapsedList => html_entity_decode(strip_tags($formattedState), ENT_QUOTES | ENT_HTML5),
                default => (string) Frontend::value($formattedState),
            };

            return [
                'attributes' => $itemAttributes,
                'item' => [
                    'content' => $contentAttributes ? Frontend::attributes($contentAttributes) : null,
                    'text' => $isCollapsedList ? null : Frontend::text($formattedState),
                    'parts' => $collapsedListParts,
                    'url' => $url,
                    'shouldOpenUrlInNewTab' => filled($url) && $shouldOpenUrlInNewTab,
                    'icon' => $icon,
                    'iconSize' => $iconSize->value,
                    'iconAttributes' => filled($icon) ? Frontend::attributes((new FilamentComponentAttributeBag)->color(IconComponent::class, $iconColor)) : null,
                    'iconPosition' => ($iconPosition === IconPosition::After) ? 'after' : 'before',
                    'tooltip' => Frontend::text($tooltip),
                    'copyable' => $isCopyable ? [
                        'state' => $this->getCopyableState($stateItem, $relatedRecord) ?? (($formattedState instanceof Htmlable) ? $formattedState->toHtml() : (string) Frontend::value($formattedState)),
                        'message' => $this->getCopyMessage($stateItem, $relatedRecord),
                        'duration' => $this->getCopyMessageDuration($stateItem, $relatedRecord),
                        'label' => __('filament::components/copyable.label', ['label' => $plainFormattedState]),
                        'failureMessage' => __('filament::components/copyable.messages.failed'),
                    ] : null,
                ],
            ];
        };

        $descriptionAbove = $this->getDescriptionAbove();
        $descriptionBelow = $this->getDescriptionBelow();
        $hasDescriptions = filled($descriptionAbove) || filled($descriptionBelow);

        if (
            ($stateCount === 1) &&
            (! $isBulleted) &&
            (! $hasDescriptions) &&
            (! $lineClamp)
        ) {
            ['attributes' => $itemAttributes, 'item' => $item] = $getItem(Arr::first($state), Arr::first($relatedRecords));

            return [
                'isEmpty' => false,
                'layout' => 'single',
                'attributes' => Frontend::attributes($attributes->merge($itemAttributes->getAttributes(), escape: false)),
                'items' => [$item],
            ];
        }

        $attributes = $attributes
            ->class([
                'fi-bulleted' => $isBulleted,
                'fi-ta-text-has-line-breaks' => $isListWithLineBreaks,
            ]);

        $items = [];

        foreach (array_values($state) as $stateItemIndex => $stateItem) {
            ['attributes' => $itemAttributes, 'item' => $item] = $getItem($stateItem, $relatedRecords[$stateItemIndex] ?? null);

            $items[] = [
                ...$item,
                'attributes' => Frontend::attributes($itemAttributes),
                'isOverListLimit' => ($stateItemIndex + 1) > $listLimit,
            ];
        }

        if ($hasDescriptions || $stateOverListLimitCount) {
            $attributes = $attributes
                ->class([
                    'fi-ta-text-has-descriptions' => $hasDescriptions,
                    'fi-ta-text-list-limited' => $stateOverListLimitCount,
                ]);

            return [
                'isEmpty' => false,
                'layout' => 'block',
                'attributes' => Frontend::attributes($attributes),
                'isParagraph' => ($stateCount === 1) && (! $isBulleted),
                'descriptionAbove' => Frontend::text($descriptionAbove),
                'descriptionBelow' => Frontend::text($descriptionBelow),
                'items' => $items,
                'listLimit' => $stateOverListLimitCount ? [
                    'isExpandable' => $isLimitedListExpandable,
                    'expandLabel' => $isLimitedListExpandable ? trans_choice('filament-tables::table.columns.text.actions.expand_list', $stateOverListLimitCount) : null,
                    'collapseLabel' => $isLimitedListExpandable ? trans_choice('filament-tables::table.columns.text.actions.collapse_list', $stateOverListLimitCount) : null,
                    'message' => $isLimitedListExpandable ? null : trans_choice('filament-tables::table.columns.text.more_list_items', $stateOverListLimitCount),
                ] : null,
            ];
        }

        return [
            'isEmpty' => false,
            'layout' => 'list',
            'attributes' => Frontend::attributes($attributes),
            'items' => $items,
        ];
    }

    public function toEmbeddedHtml(): string
    {
        $state = $this->getState();

        if ($this->canRenderOptimized($state)) {
            return $this->toOptimizedHtml($state, Arr::first($this->getRelatedRecords()));
        }

        $isBadge = $this->isBadge();
        $isListWithLineBreaks = $this->isListWithLineBreaks();
        $isLimitedListExpandable = $this->isLimitedListExpandable();

        if ($state instanceof Collection) {
            $state = $state->all();
        }

        $attributes = $this->getExtraAttributeBag()
            ->class([
                'fi-ta-text',
                'fi-inline' => $this->isInline(),
                'fi-numeric' => $this->isNumeric() || $this->isMoney(),
            ]);

        $alignment = $this->getAlignment();

        $attributes = $attributes
            ->class([
                ($alignment instanceof Alignment) ? "fi-align-{$alignment->value}" : (is_string($alignment) ? $alignment : ''),
            ]);

        $isEmpty = match (true) {
            $state instanceof RichContentAttribute => $state->isEmpty(),
            is_array($state) => collect($state)->every(static fn (mixed $stateItem): bool => ($stateItem instanceof RichContentAttribute) && $stateItem->isEmpty()),
            default => blank($state instanceof Htmlable ? $state->toHtml() : $state),
        };

        if ($isEmpty) {
            $attributes = $attributes
                ->merge([
                    'x-tooltip' => filled($tooltip = $this->getEmptyTooltip())
                        ? '{
                            content: ' . Js::from($tooltip) . ',
                            theme: $store.theme,
                            allowHTML: ' . Js::from($tooltip instanceof Htmlable) . ',
                        }'
                        : null,
                ], escape: false);

            $placeholder = $this->getPlaceholder();

            ob_start(); ?>

            <div <?= $attributes->toHtml() ?>>
                <?php if (filled($placeholder)) { ?>
                    <p class="fi-ta-placeholder">
                        <?= e($placeholder) ?>
                    </p>
                <?php } ?>
            </div>

            <?php return ob_get_clean();
        }

        $shouldOpenUrlInNewTab = $this->shouldOpenUrlInNewTab();

        $formatState = function (mixed $stateItem, ?Model $relatedRecord, mixed $formattedState = null) use ($shouldOpenUrlInNewTab): string {
            $url = $this->getUrl($stateItem, $relatedRecord);

            $item = '';

            if (filled($url)) {
                $item .= '<a ' . generate_href_html($url, $shouldOpenUrlInNewTab)->toHtml() . '>';
            }

            $item .= e($formattedState ?? $this->formatState($stateItem, $relatedRecord));

            if (filled($url)) {
                $item .= '</a>';
            }

            return $item;
        };

        /** @var array<mixed> $state */
        $state = Arr::wrap($state);
        $relatedRecords = $this->getRelatedRecordsForState($state);

        $stateCount = count($state);

        $listLimit = $this->getListLimit() ?? $stateCount;
        $stateOverListLimitCount = 0;

        if ($listLimit && ($stateCount > $listLimit)) {
            $stateOverListLimitCount = $stateCount - $listLimit;

            if (
                (! $isListWithLineBreaks) ||
                (! $isLimitedListExpandable)
            ) {
                $state = array_slice($state, 0, $listLimit);
                $relatedRecords = array_slice($relatedRecords, 0, $listLimit);
            }
        }

        $isCollapsedList = false;

        if (($stateCount > 1) && (! $isListWithLineBreaks) && (! $isBadge)) {
            $state = [
                implode(
                    ', ',
                    array_map(
                        fn (mixed $stateItem, ?Model $relatedRecord): string => $formatState($stateItem, $relatedRecord),
                        $state,
                        $relatedRecords,
                    ),
                ),
            ];
            $relatedRecords = [null];

            $stateCount = 1;
            $formatState = fn (mixed $stateItem, ?Model $relatedRecord, mixed $formattedState = null): string => $stateItem;
            $isCollapsedList = true;
        }

        $lineClamp = $this->getLineClamp();

        $attributes = $attributes
            ->class([
                'fi-ta-text-has-badges' => $isBadge,
                'fi-ta-text-has-line-clamp' => $lineClamp && (! $isBadge),
                'fi-wrapped' => $this->canWrap(),
            ]);

        $iconPosition = $this->getIconPosition();
        $isBulleted = $this->isBulleted();

        $getStateItemData = function (mixed $stateItem, ?Model $relatedRecord) use ($formatState, $iconPosition, $isBadge, $isCollapsedList, $lineClamp): array {
            $formattedState = $isCollapsedList ? $stateItem : $this->formatState($stateItem, $relatedRecord);
            $color = $this->getColor($stateItem, $relatedRecord) ?? ($isBadge ? 'primary' : null);
            $iconColor = $this->getIconColor($stateItem, $relatedRecord);

            $size = $this->getSize($stateItem, $relatedRecord);

            $iconHtml = generate_icon_html($this->getIcon($stateItem, $relatedRecord), attributes: (new FilamentComponentAttributeBag)
                ->merge(['aria-hidden' => 'true'], escape: false)
                ->color(IconComponent::class, $iconColor), size: match ($size) {
                    TextSize::Medium => IconSize::Medium,
                    TextSize::Large => IconSize::Large,
                    default => IconSize::Small,
                })?->toHtml();

            $isCopyable = $this->isCopyable($stateItem, $relatedRecord);

            if ($isCopyable) {
                $copyableStateJs = Js::from($this->getCopyableState($stateItem, $relatedRecord) ?? $formattedState);
                $copyMessageJs = Js::from($this->getCopyMessage($stateItem, $relatedRecord));
                $copyMessageDurationJs = Js::from($this->getCopyMessageDuration($stateItem, $relatedRecord));
                $copyLabelJs = Js::from(__('filament::components/copyable.label', [
                    'label' => ($formattedState instanceof Htmlable)
                        ? html_entity_decode(strip_tags($formattedState->toHtml()), ENT_QUOTES | ENT_HTML5)
                        : ($isCollapsedList ? html_entity_decode(strip_tags($formattedState), ENT_QUOTES | ENT_HTML5) : $formattedState),
                ]));
                $copyFailureMessageJs = Js::from(__('filament::components/copyable.messages.failed'));
            }

            $tooltip = $this->getTooltip($stateItem, $relatedRecord);

            return [
                'attributes' => (new FilamentComponentAttributeBag)
                    ->class([
                        'fi-ta-text-item',
                        (($fontFamily = $this->getFontFamily($stateItem, $relatedRecord)) instanceof FontFamily) ? "fi-font-{$fontFamily->value}" : (is_string($fontFamily) ? $fontFamily : ''),
                    ])
                    ->when(
                        ! $isBadge,
                        fn (ComponentAttributeBag $attributes) => $attributes
                            ->class([
                                ($size instanceof TextSize) ? "fi-size-{$size->value}" : $size,
                                (($weight = $this->getWeight($stateItem, $relatedRecord)) instanceof FontWeight) ? "fi-font-{$weight->value}" : (is_string($weight) ? $weight : ''),
                            ])
                            ->when($lineClamp, fn (ComponentAttributeBag $attributes) => $attributes->style([
                                "--line-clamp: {$lineClamp}",
                            ]))
                            ->color(ItemComponent::class, $color)
                    ),
                'contentAttributes' => ($isBadge || $isCopyable || filled($tooltip))
                    ? (new FilamentComponentAttributeBag)
                        ->merge([
                            'x-data' => $isCopyable ? 'filamentCopyable' : null,
                            'x-bind' => $isCopyable ? 'bindings' : null,
                            'x-bind:aria-label' => $isCopyable ? "isStandalone ? {$copyLabelJs} : null" : null,
                            'x-on:click.prevent.stop' => $isCopyable
                                ? <<<JS
                                if (isStandalone) {
                                    copy({$copyableStateJs}, {$copyMessageJs}, {$copyMessageDurationJs}, {$copyFailureMessageJs})
                                } else {
                                    window.navigator.clipboard.writeText({$copyableStateJs})
                                    \$tooltip({$copyMessageJs}, {
                                        theme: \$store.theme,
                                        timeout: {$copyMessageDurationJs},
                                    })
                                }
                                JS
                                : null,
                            'x-tooltip' => filled($tooltip)
                                ? '{
                                content: ' . Js::from($tooltip) . ',
                                theme: $store.theme,
                                allowHTML: ' . Js::from($tooltip instanceof Htmlable) . ',
                            }'
                                : null,
                        ], escape: false)
                        ->class([
                            'fi-copyable' => $isCopyable,
                        ])
                        ->when(
                            $isBadge,
                            fn (ComponentAttributeBag $attributes) => $attributes
                                ->class([
                                    'fi-badge' => $isBadge,
                                    ($size instanceof TextSize) ? "fi-size-{$size->value}" : $size,
                                ])
                                ->color(BadgeComponent::class, $color ?? 'primary'),
                        )
                    : null,
                'iconAfterHtml' => ($iconPosition === IconPosition::After) ? $iconHtml : '',
                'iconBeforeHtml' => ($iconPosition === IconPosition::Before) ? $iconHtml : '',
                'html' => $formatState($stateItem, $relatedRecord, $formattedState),
            ];
        };

        $descriptionAbove = $this->getDescriptionAbove();
        $descriptionBelow = $this->getDescriptionBelow();
        $hasDescriptions = filled($descriptionAbove) || filled($descriptionBelow);

        if (
            ($stateCount === 1) &&
            (! $isBulleted) &&
            (! $hasDescriptions) &&
            (! $lineClamp)
        ) {
            $stateItem = Arr::first($state);
            $relatedRecord = Arr::first($relatedRecords);
            [
                'attributes' => $stateItemAttributes,
                'contentAttributes' => $stateItemContentAttributes,
                'html' => $stateItemHtml,
                'iconAfterHtml' => $stateItemIconAfterHtml,
                'iconBeforeHtml' => $stateItemIconBeforeHtml,
            ] = $getStateItemData($stateItem, $relatedRecord);

            ob_start(); ?>

            <div <?= $attributes
                ->merge($stateItemAttributes->getAttributes(), escape: false)
                ->toHtml() ?>>
                <?php if ($stateItemContentAttributes) { ?>
                    <span <?= $stateItemContentAttributes->toHtml() ?>>
                <?php } ?>

                <?= $stateItemIconBeforeHtml ?>
                <?= $stateItemHtml ?>
                <?= $stateItemIconAfterHtml ?>

                <?php if ($stateItemContentAttributes) { ?>
                    </span>
                <?php } ?>
            </div>

            <?php return ob_get_clean();
        }

        $attributes = $attributes
            ->class([
                'fi-bulleted' => $isBulleted,
                'fi-ta-text-has-line-breaks' => $isListWithLineBreaks,
            ]);

        if ($hasDescriptions || $stateOverListLimitCount) {
            $attributes = $attributes
                ->merge([
                    'x-data' => ($stateOverListLimitCount && $isLimitedListExpandable)
                        ? '{ isLimited: true }'
                        : null,
                ], escape: false)
                ->class([
                    'fi-ta-text-has-descriptions' => $hasDescriptions,
                    'fi-ta-text-list-limited' => $stateOverListLimitCount,
                ]);

            ob_start(); ?>

            <div <?= $attributes->toHtml() ?>>
                <?php if (filled($descriptionAbove)) { ?>
                    <p class="fi-ta-text-description">
                        <?= e($descriptionAbove) ?>
                    </p>
                <?php } ?>

                <?php if (($stateCount === 1) && (! $isBulleted)) { ?>
                    <?php
                        $stateItem = Arr::first($state);
                    $relatedRecord = Arr::first($relatedRecords);
                    [
                        'attributes' => $stateItemAttributes,
                        'contentAttributes' => $stateItemContentAttributes,
                        'html' => $stateItemHtml,
                        'iconAfterHtml' => $stateItemIconAfterHtml,
                        'iconBeforeHtml' => $stateItemIconBeforeHtml,
                    ] = $getStateItemData($stateItem, $relatedRecord);
                    ?>

                    <p <?= $stateItemAttributes->toHtml() ?>>
                        <?php if ($stateItemContentAttributes) { ?>
                            <span <?= $stateItemContentAttributes->toHtml() ?>>
                        <?php } ?>

                        <?= $stateItemIconBeforeHtml ?>
                        <?= $stateItemHtml ?>
                        <?= $stateItemIconAfterHtml ?>

                        <?php if ($stateItemContentAttributes) { ?>
                            </span>
                        <?php } ?>
                    </p>
                <?php } else { ?>
                    <ul>
                        <?php $stateIteration = 1; ?>

                        <?php foreach ($state as $stateItemIndex => $stateItem) { ?>
                            <?php [
                                'attributes' => $stateItemAttributes,
                                'contentAttributes' => $stateItemContentAttributes,
                                'html' => $stateItemHtml,
                                'iconAfterHtml' => $stateItemIconAfterHtml,
                                'iconBeforeHtml' => $stateItemIconBeforeHtml,
                            ] = $getStateItemData($stateItem, $relatedRecords[$stateItemIndex] ?? null); ?>

                            <li
                                <?php if ($stateIteration > $listLimit) { ?>
                                    x-show="! isLimited"
                                    x-cloak
                                    x-transition
                                <?php } ?>
                                <?= $stateItemAttributes->toHtml() ?>
                            >
                                <?php if ($stateItemContentAttributes) { ?>
                                    <span <?= $stateItemContentAttributes->toHtml() ?>>
                                <?php } ?>

                                <?= $stateItemIconBeforeHtml ?>
                                <?= $stateItemHtml ?>
                                <?= $stateItemIconAfterHtml ?>

                                <?php if ($stateItemContentAttributes) { ?>
                                    </span>
                                <?php } ?>
                            </li>

                            <?php $stateIteration++ ?>
                        <?php } ?>
                    </ul>
                <?php } ?>

                <?php if ($stateOverListLimitCount) { ?>
                    <div class="fi-ta-text-list-limited-message">
                        <?php
                            // These stay `<div role="button">` — not a real `<button>`, and deliberately without
                            // `tabindex`. When the column has a record URL or action, the table wraps the whole cell
                            // content in an `<a>` / `<button>` (see the record-content wrapper in the tables view), and
                            // a `<button>` — or any element with `tabindex` — is interactive content that is invalid
                            // nested inside a link/button. `role="button"` + `aria-expanded` expose the control's
                            // purpose and state to assistive tech without introducing that invalid nesting.
                    ?>
                        <?php if ($isLimitedListExpandable) { ?>
                            <div
                                role="button"
                                x-bind:aria-expanded="(! isLimited).toString()"
                                x-on:click.prevent.stop="isLimited = false"
                                x-show="isLimited"
                                class="fi-link fi-size-xs"
                            >
                                <?= trans_choice('filament-tables::table.columns.text.actions.expand_list', $stateOverListLimitCount) ?>
                            </div>

                            <div
                                role="button"
                                x-bind:aria-expanded="(! isLimited).toString()"
                                x-on:click.prevent.stop="isLimited = true"
                                x-cloak
                                x-show="! isLimited"
                                class="fi-link fi-size-xs"
                            >
                                <?= trans_choice('filament-tables::table.columns.text.actions.collapse_list', $stateOverListLimitCount) ?>
                            </div>
                        <?php } else { ?>
                            <?= trans_choice('filament-tables::table.columns.text.more_list_items', $stateOverListLimitCount) ?>
                        <?php } ?>
                    </div>
                <?php } ?>

                <?php if (filled($descriptionBelow)) { ?>
                    <p class="fi-ta-text-description">
                        <?= e($descriptionBelow) ?>
                    </p>
                <?php } ?>
            </div>

            <?php return ob_get_clean();
        }

        ob_start(); ?>

        <ul <?= $attributes->toHtml() ?>>
            <?php foreach ($state as $stateItemIndex => $stateItem) { ?>
                <?php [
                    'attributes' => $stateItemAttributes,
                    'contentAttributes' => $stateItemContentAttributes,
                    'html' => $stateItemHtml,
                    'iconAfterHtml' => $stateItemIconAfterHtml,
                    'iconBeforeHtml' => $stateItemIconBeforeHtml,
                ] = $getStateItemData($stateItem, $relatedRecords[$stateItemIndex] ?? null); ?>

                <li <?= $stateItemAttributes->toHtml() ?>>
                    <?php if ($stateItemContentAttributes) { ?>
                        <span <?= $stateItemContentAttributes->toHtml() ?>>
                    <?php } ?>

                    <?= $stateItemIconBeforeHtml ?>
                    <?= $stateItemHtml ?>
                    <?= $stateItemIconAfterHtml ?>

                    <?php if ($stateItemContentAttributes) { ?>
                        </span>
                    <?php } ?>
                </li>
            <?php } ?>
        </ul>

        <?php return ob_get_clean();
    }
}
