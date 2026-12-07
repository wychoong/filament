<?php

namespace Filament\Tests\Fixtures\Inertia\CustomComponents;

use Filament\Schemas\Components\Text;
use Filament\Support\Components\Attributes\Exposed;

/**
 * A text component (rendered as one) with a method the front end may call, and one it may not.
 */
class GreetingText extends Text
{
    #[Exposed]
    public function greet(string $name): string
    {
        return "Hello, {$name}";
    }

    public function secret(): string
    {
        return 'not exposed';
    }
}
