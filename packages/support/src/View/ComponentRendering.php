<?php

namespace Filament\Support\View;

use Closure;

/**
 * Hooks into the front-end driver's Blade rendering, used by the embedded HTML of Filament's components: whether
 * the output is morphed into a page already on screen (so optional siblings need boundary markers), and the
 * driver's record of the current Blade loop (so nested views keep their keys). The Livewire driver sets them;
 * without it, there are no markers and no loop to keep.
 */
class ComponentRendering
{
    /**
     * @var ?Closure(): bool
     */
    protected static ?Closure $isMorphingUsing = null;

    /**
     * @var ?Closure(): mixed
     */
    protected static ?Closure $getLoopUsing = null;

    /**
     * @var ?Closure(mixed): void
     */
    protected static ?Closure $setLoopUsing = null;

    /**
     * @param  ?Closure(): bool  $isMorphing
     * @param  ?Closure(): mixed  $getLoop
     * @param  ?Closure(mixed): void  $setLoop
     */
    public static function using(?Closure $isMorphing, ?Closure $getLoop, ?Closure $setLoop): void
    {
        static::$isMorphingUsing = $isMorphing;
        static::$getLoopUsing = $getLoop;
        static::$setLoopUsing = $setLoop;
    }

    public static function isMorphing(): bool
    {
        return static::$isMorphingUsing ? (bool) (static::$isMorphingUsing)() : false;
    }

    public static function getLoop(): mixed
    {
        return static::$getLoopUsing ? (static::$getLoopUsing)() : null;
    }

    public static function setLoop(mixed $loop): void
    {
        if (static::$setLoopUsing) {
            (static::$setLoopUsing)($loop);
        }
    }
}
