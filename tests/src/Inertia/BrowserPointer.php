<?php

namespace Filament\Tests\Inertia;

use Closure;
use Pest\Browser\Playwright\Client;
use Pest\Browser\Playwright\Page;

/**
 * Drags with Playwright's mouse in small steps, for Pest Browser tests. dnd-kit starts a drag only after the pointer
 * has moved a few pixels and follows `pointermove` events, which a locator's `dragTo()` (one jump, HTML5 drag events)
 * does not send.
 */
class BrowserPointer
{
    /**
     * Presses the mouse on the centre of the first element, moves it in steps to the centre of the second (shifted by
     * `$offsetY` pixels, to land above or below it) and releases it.
     */
    public static function drag(object $webpage, string $from, string $to, int $offsetY = 0, int $steps = 20): void
    {
        $page = static::page($webpage);

        /** @var array{0: array{x: float, y: float}, 1: array{x: float, y: float}} $points */
        $points = $page->evaluate(<<<'JS'
            ([from, to]) => [from, to].map((selector) => {
                const element = document.querySelector(selector)
                element.scrollIntoView({ block: 'center' })
                const box = element.getBoundingClientRect()

                return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
            })
            JS, [$from, $to]);

        [$start, $end] = $points;

        static::send($page, 'mouseMove', ['x' => $start['x'], 'y' => $start['y']]);
        static::send($page, 'mouseDown', ['button' => 'left', 'clickCount' => 1]);
        static::send($page, 'mouseMove', ['x' => $start['x'], 'y' => $start['y'] + 8, 'steps' => 4]);
        static::send($page, 'mouseMove', ['x' => $end['x'], 'y' => $end['y'] + $offsetY, 'steps' => $steps]);
        static::send($page, 'mouseUp', ['button' => 'left', 'clickCount' => 1]);
    }

    protected static function page(object $webpage): Page
    {
        return Closure::bind(fn (): Page => $this->page, $webpage, $webpage::class)();
    }

    /**
     * @param  array<string, mixed>  $params
     */
    protected static function send(Page $page, string $method, array $params): void
    {
        $guid = Closure::bind(fn (): string => $this->guid, $page, Page::class)();

        foreach (Client::instance()->execute($guid, $method, $params) as $message) {
            // Waits for Playwright's answer.
        }
    }
}
