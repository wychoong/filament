<?php

namespace Filament\Widgets\Concerns;

use Filament\Support\Components\Attributes\Unexposed;

trait CanPoll
{
    protected ?string $pollingInterval = '5s';

    protected function getPollingInterval(): ?string
    {
        return $this->pollingInterval;
    }

    /**
     * The polling interval in milliseconds, for a JavaScript front end, from Livewire's `wire:poll` syntax
     * (`5s`, `750ms`, or a number of milliseconds), or `null` when the widget does not poll.
     */
    #[Unexposed]
    public function getPollingIntervalInMilliseconds(): ?int
    {
        $interval = $this->getPollingInterval();

        if (blank($interval) || (! preg_match('/^(\d+(?:\.\d+)?)\s*(ms|s)?$/', trim($interval), $matches))) {
            return null;
        }

        $milliseconds = (int) round(((float) $matches[1]) * ((($matches[2] ?? 'ms') === 's') ? 1000 : 1));

        return ($milliseconds > 0) ? $milliseconds : null;
    }
}
