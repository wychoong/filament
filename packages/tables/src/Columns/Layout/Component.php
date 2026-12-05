<?php

namespace Filament\Tables\Columns\Layout;

use Closure;
use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Components\ViewComponent;
use Filament\Support\Concerns\CanGrow;
use Filament\Support\Concerns\CanSpanColumns;
use Filament\Support\Concerns\HasExtraAttributes;
use Filament\Support\Frontend\Frontend;
use Filament\Support\Hosts\HostClosureDependency;
use Filament\Support\View\ComponentAttributeBag as FilamentComponentAttributeBag;
use Filament\Tables\Columns\Column;
use Filament\Tables\Columns\Concerns\BelongsToLayout;
use Filament\Tables\Columns\Concerns\BelongsToTable;
use Filament\Tables\Columns\Concerns\CanBeHidden;
use Filament\Tables\Columns\Concerns\HasRecord;
use Filament\Tables\Columns\Concerns\HasRowLoop;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\HtmlString;
use Illuminate\View\ComponentAttributeBag;
use LogicException;
use ReflectionMethod;

class Component extends ViewComponent
{
    use BelongsToLayout;
    use BelongsToTable;
    use CanBeHidden;
    use CanGrow;
    use CanSpanColumns;
    use HasExtraAttributes;
    use HasRecord;
    use HasRowLoop;

    protected string $evaluationIdentifier = 'layout';

    protected string $viewIdentifier = 'layout';

    /**
     * @var array<Column | Component> | Closure
     */
    protected array | Closure $components = [];

    protected bool $isCollapsible = false;

    protected bool | Closure $isCollapsed = true;

    /**
     * @param  array<Column | Component> | Closure  $schema
     */
    public function schema(array | Closure $schema): static
    {
        $this->components($schema);

        return $this;
    }

    /**
     * @param  array<Column | Component> | Closure  $components
     */
    public function components(array | Closure $components): static
    {
        $this->components = $components;

        return $this;
    }

    public function collapsible(bool $condition = true): static
    {
        $this->isCollapsible = $condition;

        return $this;
    }

    public function collapsed(bool | Closure $condition = true): static
    {
        $this->collapsible();
        $this->isCollapsed = $condition;

        return $this;
    }

    public function isCollapsed(): bool
    {
        return (bool) $this->evaluate($this->isCollapsed);
    }

    /**
     * @return array<string, Column>
     */
    public function getColumns(): array
    {
        $columns = [];

        foreach ($this->getComponents() as $component) {
            if ($component instanceof Column) {
                $columns[$component->getName()] = $component;

                continue;
            }

            $columns = [
                ...$columns,
                ...$component->getColumns(),
            ];
        }

        return $columns;
    }

    /**
     * @return array<Column | Component>
     */
    public function getComponents(): array
    {
        return array_map(function (Component | Column $component): Component | Column {
            return $component->layout($this);
        }, $this->evaluate($this->components));
    }

    public function getTable(): Table
    {
        return $this->table ?? $this->getLayout()?->getTable() ?? throw new LogicException('The column layout component is not mounted to a table.');
    }

    public function hasTable(): bool
    {
        return isset($this->table) || ($this->getLayout()?->hasTable() ?? false);
    }

    public function isCollapsible(): bool
    {
        return $this->isCollapsible;
    }

    /**
     * @return array<mixed>
     */
    protected function resolveDefaultClosureDependencyForEvaluationByName(string $parameterName): array
    {
        return match ($parameterName) {
            'host' => HostClosureDependency::host($this->getLivewire()),
            'livewire' => HostClosureDependency::livewire($this->getLivewire()),
            'inertia' => HostClosureDependency::inertia($this->getLivewire()),
            'record' => [$this->getRecord()],
            'rowLoop' => [$this->getRowLoop()],
            'table' => [$this->getTable()],
            default => parent::resolveDefaultClosureDependencyForEvaluationByName($parameterName),
        };
    }

    /**
     * @return array<mixed>
     */
    protected function resolveDefaultClosureDependencyForEvaluationByType(string $parameterType): array
    {
        $record = is_a($parameterType, Model::class, allow_string: true) ? $this->getRecord() : null;

        if (! $record) {
            return parent::resolveDefaultClosureDependencyForEvaluationByType($parameterType);
        }

        if (! ($record instanceof Model)) {
            return parent::resolveDefaultClosureDependencyForEvaluationByType($parameterType);
        }

        return match ($parameterType) {
            Model::class, $record::class => [$record],
            default => parent::resolveDefaultClosureDependencyForEvaluationByType($parameterType),
        };
    }

    public function renderInLayout(): ?HtmlString
    {
        if ($this->isHidden()) {
            return null;
        }

        $attributes = $this->getLayoutAttributeBag();

        ob_start(); ?>

        <div <?= $attributes->toHtml() ?>>
            <?= $this->toHtml() ?>
        </div>

        <?php return new HtmlString(ob_get_clean());
    }

    /**
     * The attributes of the element that places the component in its parent layout: its grid column, whether it
     * grows, and the breakpoints it is hidden or visible from.
     */
    public function getLayoutAttributeBag(): FilamentComponentAttributeBag
    {
        return (new FilamentComponentAttributeBag)
            ->gridColumn(
                $this->getColumnSpan(),
                $this->getColumnStart(),
            )
            ->class([
                'fi-growable' => $this->canGrow(),
                (filled($hiddenFrom = $this->getHiddenFrom()) ? "{$hiddenFrom}:fi-hidden" : ''),
                (filled($visibleFrom = $this->getVisibleFrom()) ? "{$visibleFrom}:fi-visible" : ''),
            ]);
    }

    /**
     * The attributes of the component's own element, around its components.
     */
    protected function getContainerAttributeBag(): ComponentAttributeBag
    {
        return $this->getExtraAttributeBag();
    }

    /**
     * The name the front end looks the component up by: its view when it has one (`View`), otherwise the class that
     * declares its embedded HTML, as for columns.
     */
    #[Unexposed]
    public function getFrontendType(): string
    {
        if ($this->hasView()) {
            return $this->getView();
        }

        $embeddedHtmlClass = (new ReflectionMethod($this, 'toEmbeddedHtml'))->getDeclaringClass()->getName();

        return ($embeddedHtmlClass === ViewComponent::class) ? static::class : $embeddedHtmlClass;
    }

    /**
     * The class and style of the component's own element, for a JavaScript front end.
     *
     * @return array{class: ?string, style: ?string}
     */
    #[Unexposed]
    public function getFrontendContainerAttributes(): array
    {
        return Frontend::attributes($this->getContainerAttributeBag());
    }
}
