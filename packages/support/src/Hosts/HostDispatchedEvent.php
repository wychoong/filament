<?php

namespace Filament\Support\Hosts;

/**
 * A browser event dispatched by a host component while a driver other than Livewire drives it.
 *
 * The fluent methods mirror Livewire's `Dispatch` object, so code that targets an event keeps working.
 */
class HostDispatchedEvent
{
    protected ?string $target = null;

    protected bool $isSelf = false;

    protected bool $isUp = false;

    /**
     * @param  array<mixed>  $parameters
     */
    public function __construct(
        protected string $name,
        protected array $parameters = [],
    ) {}

    public function self(): static
    {
        $this->isSelf = true;

        return $this;
    }

    public function up(): static
    {
        $this->isUp = true;

        return $this;
    }

    public function component(string $name): static
    {
        $this->target = $name;

        return $this;
    }

    public function to(string $name): static
    {
        return $this->component($name);
    }

    public function getName(): string
    {
        return $this->name;
    }

    /**
     * @return array<mixed>
     */
    public function getParameters(): array
    {
        return $this->parameters;
    }

    /**
     * @return array{name: string, parameters: array<mixed>, target: ?string, self: bool, up: bool}
     */
    public function toArray(): array
    {
        return [
            'name' => $this->name,
            'parameters' => $this->parameters,
            'target' => $this->target,
            'self' => $this->isSelf,
            'up' => $this->isUp,
        ];
    }
}
