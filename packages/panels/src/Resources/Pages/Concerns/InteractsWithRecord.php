<?php

namespace Filament\Resources\Pages\Concerns;

use Filament\Actions\Action;
use Filament\Actions\DeleteAction;
use Filament\Actions\ForceDeleteAction;
use Filament\Resources\Pages\Page;
use Filament\Support\Components\Attributes\Unexposed;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Database\Eloquent\Model;
use Livewire\Attributes\Locked;
use ReflectionMethod;
use ReflectionNamedType;
use ReflectionUnionType;

trait InteractsWithRecord
{
    protected bool $hasResolvedRecordForRequest = false;

    #[Locked]
    public Model | int | string | null $record;

    protected function resolveRecordPropertyFromLivewire(): void
    {
        if ($this->hasResolvedRecordForRequest || (! ($this->record instanceof Model))) {
            return;
        }

        parent::resolveRecordPropertyFromLivewire();

        $this->hasResolvedRecordForRequest = true;
    }

    #[Unexposed]
    public function mountCanAuthorizeAccess(): void
    {
        abort_unless(static::canAccess(['record' => $this->getRecord()]), 403);
    }

    #[Unexposed]
    public function hydrateCanAuthorizeAccess(): void
    {
        abort_unless(static::canAccess(['record' => $this->getRecord()]), 403);
    }

    #[Unexposed]
    public function getRecord(): Model
    {
        abort_unless($this->record instanceof Model, 404);

        return $this->record;
    }

    #[Unexposed]
    public function hasRecord(): bool
    {
        return filled($this->record);
    }

    #[Unexposed]
    public function getRecordTitle(): string | Htmlable
    {
        $resource = static::getResource();

        if (! $resource::hasRecordTitle()) {
            return $resource::getTitleCaseModelLabel();
        }

        return $resource::getRecordTitle($this->getRecord());
    }

    /**
     * @return array<string>
     */
    #[Unexposed]
    public function getBreadcrumbs(): array
    {
        $breadcrumbs = $this->getResourceBreadcrumbs();

        $resource = static::getResource();
        $record = $this->getRecord();

        if ($record->exists && $resource::hasRecordTitle()) {
            if ($resource::hasPage('view') && $resource::canView($record)) {
                $breadcrumbs[
                    $this->getResourceUrl('view')
                ] = $this->getRecordTitle();
            } elseif ($resource::hasPage('edit') && $resource::canEdit($record)) {
                $breadcrumbs[
                    $this->getResourceUrl('edit')
                ] = $this->getRecordTitle();
            } else {
                $breadcrumbs[] = $this->getRecordTitle();
            }
        }

        $breadcrumbs[] = $this->getBreadcrumb();

        return $breadcrumbs;
    }

    protected function afterActionCalled(Action $action): void
    {
        parent::afterActionCalled($action);

        if ($this->getRecord()->exists) {
            return;
        }

        // Ensure that Livewire does not attempt to dehydrate
        // a record that does not exist.
        $this->record = null;
    }

    /**
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function getSubNavigationParameters(): array
    {
        return [
            'record' => $this->getRecord(),
        ];
    }

    /**
     * @param  class-string  $resource
     */
    protected static function acceptsRecordSubNavigationPage(string $resource, object $page): bool
    {
        $type = (new ReflectionMethod($resource, 'getRecordSubNavigation'))->getParameters()[0]?->getType();

        if ($type === null) {
            return true;
        }

        $types = ($type instanceof ReflectionUnionType) ? $type->getTypes() : [$type];

        foreach ($types as $namedType) {
            if (($namedType instanceof ReflectionNamedType) && ((! $namedType->isBuiltin()) || ($namedType->getName() === 'object')) && (($namedType->getName() === 'object') || ($page instanceof ($namedType->getName())))) {
                return true;
            }
        }

        return false;
    }

    #[Unexposed]
    public function getSubNavigation(): array
    {
        // `Resource::getRecordSubNavigation(Page $page)` is typed with the older name of the resource page, the
        // Livewire class, and applications override it with that type. A page of the Inertia driver is only passed
        // to an override whose parameter accepts it: untyped, or a union with
        // `Filament\Inertia\Resources\Pages\Page` (a wider type, so the override stays compatible).
        if (! static::acceptsRecordSubNavigationPage(static::getResource(), $this)) {
            return [];
        }

        return static::getResource()::getRecordSubNavigation($this);
    }

    /**
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function getWidgetData(): array
    {
        return [
            'record' => $this->getRecord(),
        ];
    }

    /**
     * @return Model|class-string<Model>|null
     */
    protected function getMountedActionSchemaModel(): Model | string | null
    {
        return $this->getRecord();
    }

    #[Unexposed]
    public function getDefaultActionRecord(Action $action): ?Model
    {
        return $this->hasRecord() ? $this->getRecord() : null;
    }

    #[Unexposed]
    public function getDefaultActionRecordTitle(Action $action): ?string
    {
        return $this->getRecordTitle();
    }

    #[Unexposed]
    public function getDefaultActionSuccessRedirectUrl(Action $action): ?string
    {
        return match (true) {
            $action instanceof DeleteAction, $action instanceof ForceDeleteAction => $this->getResourceUrl(),
            default => null,
        };
    }
}
