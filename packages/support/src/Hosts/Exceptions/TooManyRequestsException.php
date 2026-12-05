<?php

namespace Filament\Support\Hosts\Exceptions;

/*
 * The exception `Filament\Support\Hosts\Concerns\WithRateLimiting` throws: that of
 * `danharrin/livewire-rate-limiting` when it is installed, otherwise Filament's own.
 */
class_alias(
    class_exists('DanHarrin\\LivewireRateLimiting\\Exceptions\\TooManyRequestsException')
        ? 'DanHarrin\\LivewireRateLimiting\\Exceptions\\TooManyRequestsException'
        : \Filament\Support\RateLimiting\TooManyRequestsException::class,
    TooManyRequestsException::class,
);

if (false) { /** @phpstan-ignore if.alwaysFalse */
    class TooManyRequestsException extends \Filament\Support\RateLimiting\TooManyRequestsException {}
}
