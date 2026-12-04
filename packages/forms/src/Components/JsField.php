<?php

namespace Filament\Forms\Components;

use Closure;
use Filament\Support\Frontend\Frontend;
use Filament\Support\Icons\Heroicon;
use Filament\Support\RawJs;

class JsField extends Field
{
    use Concerns\HasJsRenderer;

    protected string | RawJs | Closure | null $renderer = null;

    /** @var array<string, mixed> | Closure | null */
    protected array | Closure | null $rendererConfiguration = null;

    /** @param array<string, mixed> | Closure | null $configuration */
    public function rendererConfiguration(array | Closure | null $configuration): static
    {
        $this->rendererConfiguration = $configuration;

        return $this;
    }

    /** @return array<string, mixed> */
    public function getRendererConfiguration(): array
    {
        return $this->evaluate($this->rendererConfiguration) ?? [];
    }

    public function renderer(string | RawJs | Closure | null $renderer): static
    {
        $this->renderer = $renderer;

        return $this;
    }

    public function getRenderer(): string | RawJs | null
    {
        return $this->evaluate($this->renderer);
    }

    /**
     * The renderer and its configuration, for the front end's JS renderer contract. A renderer given as
     * `RawJs` is developer-authored code, sent as `code`; a module URL is sent as `url`.
     *
     * @return array<string, mixed>
     */
    protected function getFrontendProps(): array
    {
        $renderer = $this->getRenderer();

        return [
            ...parent::getFrontendProps(),
            'renderer' => match (true) {
                $renderer instanceof RawJs => ['code' => $renderer->toHtml()],
                filled($renderer) => ['url' => $renderer],
                default => null,
            },
            'rendererConfiguration' => Frontend::value($this->getRendererConfiguration()),
            'isReadOnly' => $this->isReadOnly(),
            'ariaDescribedBy' => implode(' ', $this->getDescriptionIds()),
            'loadingLabel' => __('filament::loading.label'),
            'errorLabel' => __('filament::loading.error'),
            'errorIcon' => Frontend::icon(Heroicon::ExclamationCircle),
        ];
    }
}
