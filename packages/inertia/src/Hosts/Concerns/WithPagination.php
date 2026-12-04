<?php

namespace Filament\Inertia\Hosts\Concerns;

use Illuminate\Pagination\Paginator;
use Illuminate\Support\Str;

/**
 * Pagination state for the plain host, with the same methods as `Livewire\WithPagination`.
 *
 * Pages are read from the query string, since the Inertia driver keeps table state in the URL.
 */
trait WithPagination
{
    /**
     * @var array<string, int | string>
     */
    public array $paginators = [];

    public function getPage(string $pageName = 'page'): int | string
    {
        return $this->paginators[$pageName] ?? Paginator::resolveCurrentPage($pageName);
    }

    public function previousPage(string $pageName = 'page'): void
    {
        $this->setPage(max(((int) $this->getPage($pageName)) - 1, 1), $pageName);
    }

    public function nextPage(string $pageName = 'page'): void
    {
        $this->setPage(((int) $this->getPage($pageName)) + 1, $pageName);
    }

    public function gotoPage(int | string $page, string $pageName = 'page'): void
    {
        $this->setPage($page, $pageName);
    }

    public function resetPage(?string $pageName = 'page'): void
    {
        $this->setPage(1, $pageName ?? 'page');
    }

    public function setPage(int | string $page, ?string $pageName = 'page'): void
    {
        $pageName ??= 'page';

        if (is_numeric($page)) {
            $page = (int) (($page <= 0) ? 1 : $page);
        }

        $beforeMethod = 'updating' . ucfirst(Str::camel($pageName));
        $afterMethod = 'updated' . ucfirst(Str::camel($pageName));

        if (method_exists($this, 'updatingPaginators')) {
            $this->updatingPaginators($page, $pageName);
        }

        if (method_exists($this, $beforeMethod)) {
            $this->{$beforeMethod}($page, null);
        }

        $this->paginators[$pageName] = $page;

        if (method_exists($this, 'updatedPaginators')) {
            $this->updatedPaginators($page, $pageName);
        }

        if (method_exists($this, $afterMethod)) {
            $this->{$afterMethod}($page, null);
        }
    }
}
