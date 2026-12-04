<?php

namespace Filament\Support\Hosts\Exceptions;

use LogicException;

class LivewireOnlyMethodException extends LogicException
{
    public function __construct(string $method, string $host, string $hint = '')
    {
        parent::__construct(trim("[{$host}::{$method}()] only works in Livewire requests, and this page is served by a front-end driver without Livewire. {$hint}"));
    }
}
