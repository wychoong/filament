<?php

namespace Filament\Support\Hosts;

use Illuminate\Support\MessageBag;

/**
 * The state of one request in which a front-end driver other than Livewire drives a host component.
 *
 * Calls that Livewire would have turned into a response (redirects, browser events) are recorded here,
 * so the driver can map them to its own response.
 */
class HostContext
{
    protected ?string $redirectUrl = null;

    protected bool $shouldNavigateOnRedirect = false;

    /**
     * @var array<HostDispatchedEvent>
     */
    protected array $dispatchedEvents = [];

    protected MessageBag $errorBag;

    protected bool $isRenderSkipped = false;

    protected bool $isUpdateRequest = false;

    /**
     * Values kept for the rest of the request, as Livewire's `store()` keeps them for a component.
     *
     * @var array<string, array<string, mixed>>
     */
    protected array $requestStore = [];

    public function __construct(
        protected string $id,
    ) {
        $this->errorBag = new MessageBag;
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function redirect(string $url, bool $navigate = false): void
    {
        $this->redirectUrl = $url;
        $this->shouldNavigateOnRedirect = $navigate;
    }

    public function getRedirectUrl(): ?string
    {
        return $this->redirectUrl;
    }

    public function hasRedirect(): bool
    {
        return filled($this->redirectUrl);
    }

    /**
     * @param  array<mixed>  $parameters
     */
    public function dispatch(string $name, array $parameters = []): HostDispatchedEvent
    {
        return $this->dispatchedEvents[] = new HostDispatchedEvent($name, $parameters);
    }

    /**
     * @return array<HostDispatchedEvent>
     */
    public function getDispatchedEvents(): array
    {
        return $this->dispatchedEvents;
    }

    public function getErrorBag(): MessageBag
    {
        return $this->errorBag;
    }

    public function setErrorBag(MessageBag $errorBag): void
    {
        $this->errorBag = $errorBag;
    }

    public function skipRender(): void
    {
        $this->isRenderSkipped = true;
    }

    public function isRenderSkipped(): bool
    {
        return $this->isRenderSkipped;
    }

    /**
     * Marks the request as one that updates a page that is already on screen, as a Livewire update
     * request does, so `$old` state is available to hooks.
     */
    public function markAsUpdateRequest(): void
    {
        $this->isUpdateRequest = true;
    }

    public function isUpdateRequest(): bool
    {
        return $this->isUpdateRequest;
    }

    public function hasInRequestStore(string $key, string $index): bool
    {
        return array_key_exists($index, $this->requestStore[$key] ?? []);
    }

    public function pushToRequestStore(string $key, string $index, mixed $value): void
    {
        $this->requestStore[$key][$index] = $value;
    }
}
