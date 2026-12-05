<?php

namespace Filament\Support\RateLimiting;

use Illuminate\Support\Facades\RateLimiter;

/**
 * Rate limiting for host components when `danharrin/livewire-rate-limiting` is not installed (an
 * application with only the Inertia driver). It has the same methods, keys and exception as that
 * package's trait, which `Filament\Support\Hosts\Concerns\WithRateLimiting` resolves to when it is
 * installed.
 */
trait WithRateLimiting
{
    protected function clearRateLimiter($method = null, $component = null)
    {
        $method ??= debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, limit: 2)[1]['function'];

        $component ??= static::class;

        RateLimiter::clear($this->getRateLimitKey($method, $component));
    }

    protected function getRateLimitKey($method, $component = null)
    {
        $method ??= debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, limit: 2)[1]['function'];

        $component ??= static::class;

        return 'livewire-rate-limiter:' . sha1($component . '|' . $method . '|' . request()->ip());
    }

    protected function hitRateLimiter($method = null, $decaySeconds = 60, $component = null)
    {
        $method ??= debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, limit: 2)[1]['function'];

        $component ??= static::class;

        RateLimiter::hit($this->getRateLimitKey($method, $component), $decaySeconds);
    }

    protected function rateLimit($maxAttempts, $decaySeconds = 60, $method = null, $component = null)
    {
        $method ??= debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, limit: 2)[1]['function'];

        $component ??= static::class;

        $key = $this->getRateLimitKey($method, $component);

        if ($this->isRateLimited($maxAttempts, $method, $component)) {
            throw new TooManyRequestsException($component, $method, request()->ip(), RateLimiter::availableIn($key));
        }

        $this->hitRateLimiter($method, $decaySeconds, $component);
    }

    protected function isRateLimited($maxAttempts, $method = null, $component = null)
    {
        $method ??= debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, limit: 2)[1]['function'];

        $component ??= static::class;

        return RateLimiter::tooManyAttempts($this->getRateLimitKey($method, $component), $maxAttempts);
    }
}
