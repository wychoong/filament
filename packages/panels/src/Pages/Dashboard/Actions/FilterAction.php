<?php

namespace Filament\Pages\Dashboard\Actions;

use Filament\Actions\Action;
use Filament\Actions\Contracts\HasActions;
use Filament\Pages\Dashboard;
use Filament\Support\Facades\FilamentIcon;
use Filament\Support\Icons\Heroicon;
use Filament\View\PanelsIconAlias;
use LogicException;

class FilterAction extends Action
{
    public static function getDefaultName(): ?string
    {
        return 'filter';
    }

    protected function setUp(): void
    {
        parent::setUp();

        $this->label(__('filament-panels::pages/dashboard.actions.filter.label'));

        $this->modalHeading(fn (): string => __('filament-panels::pages/dashboard.actions.filter.modal.heading'));

        $this->modalSubmitActionLabel(__('filament-panels::pages/dashboard.actions.filter.modal.actions.apply.label'));

        $this->icon(FilamentIcon::resolve(PanelsIconAlias::PAGES_DASHBOARD_ACTIONS_FILTER) ?? Heroicon::Funnel);

        $this->defaultColor('gray');

        $this->fillForm(function (HasActions $host): ?array {
            if (! property_exists($host, 'filters')) {
                throw new LogicException('The [' . $host::class . '] page must implement the [' . Dashboard\Concerns\HasFilters::class . '] trait.');
            }

            return $host->filters;
        });

        $this->action(function (array $data, HasActions $host): void {
            if (! property_exists($host, 'filters')) {
                return;
            }

            $host->filters = $data;

            $this->success();
        });

        $this->slideOver();

        $this->modalWidth('md');
    }
}
