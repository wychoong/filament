<?php

namespace Filament\Support\RateLimiting;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Thrown by `WithRateLimiting` when `danharrin/livewire-rate-limiting` is not installed, with the same
 * properties as that package's exception.
 */
class TooManyRequestsException extends HttpException
{
    public $minutesUntilAvailable;

    public function __construct(
        public $component,
        public $method,
        public $ip,
        public $secondsUntilAvailable,
    ) {
        $this->minutesUntilAvailable = ceil($this->secondsUntilAvailable / 60);

        parent::__construct(429, sprintf(
            'Too many requests from [%s] to method [%s] on component: [%s]. Retry in %d seconds.',
            $this->ip,
            $this->method,
            $this->component,
            $this->secondsUntilAvailable,
        ));
    }
}
