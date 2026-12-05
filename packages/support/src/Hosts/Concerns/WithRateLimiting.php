<?php

namespace Filament\Support\Hosts\Concerns;

use Filament\Support\Hosts\Exceptions\TooManyRequestsException;

/*
 * Resolves to `DanHarrin\LivewireRateLimiting\WithRateLimiting` when that package is installed (it is
 * required by `filament/livewire`), so code that catches its exception keeps working, and to Filament's
 * own copy otherwise. `Filament\Support\Hosts\Exceptions\TooManyRequestsException` follows the same choice.
 */
class_alias(
    trait_exists('DanHarrin\\LivewireRateLimiting\\WithRateLimiting')
        ? 'DanHarrin\\LivewireRateLimiting\\WithRateLimiting'
        : \Filament\Support\RateLimiting\WithRateLimiting::class,
    WithRateLimiting::class,
);

// A type declaration or `catch` does not autoload a class, so the exception's alias is defined with the trait's.
class_exists(TooManyRequestsException::class);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    trait WithRateLimiting
    {
        use \Filament\Support\RateLimiting\WithRateLimiting;
    }
}
