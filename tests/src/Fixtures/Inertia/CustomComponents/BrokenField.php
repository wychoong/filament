<?php

namespace Filament\Tests\Fixtures\Inertia\CustomComponents;

use Filament\Forms\Components\Field;

/**
 * A field whose module is registered at a URL that does not serve it.
 */
class BrokenField extends Field
{
    protected string $view = 'fixtures.broken-module';
}
