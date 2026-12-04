<?php

namespace Filament\Support\Hosts\Concerns;

use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Hosts\Exceptions\HostPropertyNotFoundException;
use Filament\Support\Hosts\Exceptions\LivewireOnlyMethodException;
use Filament\Support\Hosts\Host;
use Filament\Support\Hosts\HostContext;
use Filament\Support\Hosts\HostDispatchedEvent;
use Illuminate\Contracts\Support\Arrayable;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\MessageBag;
use Illuminate\Support\Str;
use ReflectionClass;
use ReflectionProperty;

/**
 * The driver-neutral host contract: what a front-end driver other than Livewire relies on.
 *
 * Both host bases use this trait. `PlainHost` maps Livewire's method names straight to it. `LivewireHost`
 * maps them to it only while a `HostContext` is set (an Inertia request), and to Livewire otherwise.
 */
trait InteractsWithHostContext
{
    protected ?HostContext $hostContext = null;

    #[Unexposed]
    public function setHostContext(?HostContext $context): void
    {
        $this->hostContext = $context;
    }

    #[Unexposed]
    public function getHostContext(): ?HostContext
    {
        return $this->hostContext;
    }

    #[Unexposed]
    public function isDrivenOutsideLivewire(): bool
    {
        return $this->hostContext !== null;
    }

    protected function requireHostContext(): HostContext
    {
        return $this->hostContext ??= new HostContext(Str::random(20));
    }

    protected function hostGetId(): string
    {
        return $this->requireHostContext()->getId();
    }

    protected function hostGetName(): string
    {
        return (string) str(static::class)->replace('\\', '.')->explode('.')->map(fn (string $segment): string => Str::kebab($segment))->implode('.');
    }

    protected function hostRedirect(string $url, bool $navigate = false): void
    {
        $this->requireHostContext()->redirect($url, $navigate);
    }

    /**
     * @param  array<mixed>  $parameters
     */
    protected function hostDispatch(string $event, array $parameters): HostDispatchedEvent
    {
        return $this->requireHostContext()->dispatch($event, $parameters);
    }

    protected function hostSkipRender(): void
    {
        $this->requireHostContext()->skipRender();
    }

    protected function failLivewireOnlyMethod(string $method, string $hint = ''): never
    {
        throw new LivewireOnlyMethodException($method, static::class, $hint);
    }

    protected function hostGet(string $property): never
    {
        throw new HostPropertyNotFoundException($property, static::class);
    }

    protected function hostGetErrorBag(): MessageBag
    {
        return $this->requireHostContext()->getErrorBag();
    }

    protected function hostAddError(string $name, string $message): void
    {
        $this->hostGetErrorBag()->add($name, $message);
    }

    /**
     * @param  string | array<string> | null  $field
     */
    protected function hostResetErrorBag(string | array | null $field = null): void
    {
        if ($field === null) {
            $this->requireHostContext()->setErrorBag(new MessageBag);

            return;
        }

        $fields = (array) $field;

        $this->requireHostContext()->setErrorBag(new MessageBag(
            collect($this->hostGetErrorBag()->toArray())
                ->reject(fn (array $messages, string $key): bool => collect($fields)->contains(fn (string $field): bool => Str::is($field, $key)))
                ->all(),
        ));
    }

    /**
     * @return array<string, mixed>
     */
    protected function hostGetRules(): array
    {
        $rules = method_exists($this, 'rules') ? $this->rules() : (property_exists($this, 'rules') ? $this->rules : []);

        return ($rules instanceof Arrayable) ? $rules->toArray() : $rules;
    }

    /**
     * @return array<string, string>
     */
    protected function hostGetMessages(): array
    {
        $messages = method_exists($this, 'messages') ? $this->messages() : (property_exists($this, 'messages') ? $this->messages : []);

        return ($messages instanceof Arrayable) ? $messages->toArray() : $messages;
    }

    /**
     * @return array<string, string>
     */
    protected function hostGetValidationAttributes(): array
    {
        $attributes = method_exists($this, 'validationAttributes') ? $this->validationAttributes() : (property_exists($this, 'validationAttributes') ? $this->validationAttributes : []);

        return ($attributes instanceof Arrayable) ? $attributes->toArray() : $attributes;
    }

    /**
     * @param  array<string, mixed> | null  $rules
     * @param  array<string, string>  $messages
     * @param  array<string, string>  $attributes
     * @return array<string, mixed>
     */
    protected function hostValidate(?array $rules = null, array $messages = [], array $attributes = []): array
    {
        $rules ??= $this->getRules();
        $messages = [...$this->getMessagesForHostValidation(), ...$messages];
        $attributes = [...$this->getValidationAttributes(), ...$attributes];

        $data = $this->prepareForValidation($this->getHostDataForValidation());

        $data = collect($data)
            ->map(fn (mixed $value): mixed => ($value instanceof Arrayable) ? $value->toArray() : $value)
            ->all();

        $validator = Validator::make($data, $rules, $messages, $attributes);

        try {
            $validatedData = $validator->validate();
        } finally {
            $this->requireHostContext()->setErrorBag($validator->errors());
        }

        $this->hostResetErrorBag();

        return $validatedData;
    }

    /**
     * @param  array<string, mixed> | null  $rules
     * @param  array<string, string>  $messages
     * @param  array<string, string>  $attributes
     * @return array<string, mixed>
     */
    protected function hostValidateOnly(string $field, ?array $rules = null, array $messages = [], array $attributes = []): array
    {
        $rules = collect($rules ?? $this->getRules())
            ->filter(fn (mixed $rule, string $key): bool => Str::is($key, $field) || Str::is($field, $key))
            ->all();

        return $this->hostValidate($rules, $messages, $attributes);
    }

    /**
     * @return array<string, string>
     */
    protected function getMessagesForHostValidation(): array
    {
        return $this->getMessages();
    }

    /**
     * The public properties declared below the host base class, as Livewire collects them for validation.
     *
     * @return array<string, mixed>
     */
    protected function getHostDataForValidation(): array
    {
        $data = [];

        foreach ((new ReflectionClass($this))->getProperties(ReflectionProperty::IS_PUBLIC) as $property) {
            if ($property->isStatic()) {
                continue;
            }

            if (is_a(Host::class, $property->getDeclaringClass()->getName(), allow_string: true)) {
                continue;
            }

            if (! $property->isInitialized($this)) {
                continue;
            }

            $data[$property->getName()] = $property->getValue($this);
        }

        return $data;
    }
}
