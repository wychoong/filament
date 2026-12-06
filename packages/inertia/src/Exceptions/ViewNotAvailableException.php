<?php

namespace Filament\Inertia\Exceptions;

use Filament\Enums\FrontendFramework;
use LogicException;

class ViewNotAvailableException extends LogicException
{
    public function __construct(string $view, bool $isPage = false, FrontendFramework $framework = FrontendFramework::React)
    {
        $kind = $isPage ? 'page' : 'component';

        parent::__construct("The [{$view}] view is not available in the {$framework->getLabel()} front end: no {$kind} is registered for it. Register one in JavaScript, then tell the server with `Filament\\Inertia\\ComponentRegistry::register" . ($isPage ? 'Pages' : 'Components') . '()`, or turn the check off with `ComponentRegistry::checkViews(false)`.');
    }
}
