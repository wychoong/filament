<?php

namespace Filament\Support\Frontend\Contracts;

/**
 * An object that a JavaScript front end can render from a plain array.
 *
 * Closures are evaluated when the array is built, as Blade rendering evaluates them. Only what the
 * client needs is included. Prop names follow the PHP getters (`getLabel()` becomes `label`).
 */
interface SerializesToFrontend
{
    /**
     * @return array<string, mixed>
     */
    public function toFrontendArray(): array;
}
