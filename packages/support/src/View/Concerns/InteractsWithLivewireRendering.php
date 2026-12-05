<?php

namespace Filament\Support\View\Concerns;

use Filament\Support\View\ComponentRendering;
use Generator;
use Illuminate\View\Factory;

trait InteractsWithLivewireRendering
{
    /**
     * Bound optional siblings that could otherwise consume neighboring nodes
     * during morphing, including keyed insertions before unkeyed content.
     * Keep matching boundaries present even when their content is empty.
     * Wholly keyed sibling lists need no boundary when isolated from unkeyed content.
     * Terminal optional content needs no boundary if preceding variable siblings are isolated.
     *
     * @internal Never call or override this method. It is not part of the public API and may change in minor and patch releases.
     */
    protected function generateMorphMarkerHtml(bool $isEnd = false): string
    {
        if (! ComponentRendering::isMorphing()) {
            return '';
        }

        return $isEnd ? '<!--[if ENDBLOCK]><![endif]-->' : '<!--[if BLOCK]><![endif]-->';
    }

    /**
     * Keep nested Blade views' loop metadata.
     *
     * @internal Never call or override this method. It is not part of the public API and may change in minor and patch releases.
     *
     * @param  iterable<mixed>  $items
     * @return Generator<mixed>
     */
    protected function iterateRenderLoop(iterable $items, ?Factory $viewFactory = null): Generator
    {
        $viewFactory ??= app('view');
        $previousRenderLoop = ComponentRendering::getLoop();
        $viewFactory->addLoop($items);

        try {
            foreach ($items as $key => $item) {
                $viewFactory->incrementLoopIndices();

                yield $key => $item;
            }
        } finally {
            $viewFactory->popLoop();
            ComponentRendering::setLoop($previousRenderLoop);
        }
    }

    /**
     * The key is already evaluated; reparsing it as Blade is unnecessary.
     *
     * @internal Never call or override this method. It is not part of the public API and may change in minor and patch releases.
     */
    protected function setRenderKey(?string $key): void
    {
        ComponentRendering::setLoop([
            'count' => null,
            'index' => null,
            'key' => $key,
        ]);
    }
}
