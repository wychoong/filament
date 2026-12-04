<?php

namespace Filament\Support\Hosts\Exceptions;

use Exception;

class HostPropertyNotFoundException extends Exception
{
    public function __construct(string $property, string $host)
    {
        parent::__construct("Property [\${$property}] not found on host [{$host}].");
    }
}
