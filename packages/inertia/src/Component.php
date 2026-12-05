<?php

namespace Filament\Inertia;

use BadMethodCallException;
use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Hosts\Concerns\InteractsWithHostContext;
use Filament\Support\Hosts\HostDispatchedEvent;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Support\MessageBag;
use Throwable;

/**
 * The base of the Inertia driver's components (`Filament\Inertia\Pages\BasePage` and the classes below
 * it), as `Livewire\Component` is the base of the Livewire driver's. It is a plain PHP object.
 *
 * It provides the Livewire method names that Filament's page traits call, each mapped to the
 * driver-neutral host contract in `InteractsWithHostContext`. Methods that only make sense in a
 * Livewire request throw a `LivewireOnlyMethodException` instead of doing nothing. Signatures match
 * `Livewire\Component`'s, which have no return types, so the Filament traits that override these
 * methods are compatible with both host bases.
 */
abstract class Component
{
    use AuthorizesRequests;
    use InteractsWithHostContext;

    /**
     * @return string
     */
    #[Unexposed]
    public function getId()
    {
        return $this->hostGetId();
    }

    #[Unexposed]
    public function id(): string
    {
        return $this->getId();
    }

    /**
     * @return string
     */
    #[Unexposed]
    public function getName()
    {
        return $this->hostGetName();
    }

    /**
     * @param  string  $url
     * @param  bool  $navigate
     * @return void
     */
    #[Unexposed]
    public function redirect($url, $navigate = false)
    {
        $this->hostRedirect($url, $navigate);
    }

    /**
     * @param  string  $name
     * @param  array<mixed>  $parameters
     * @param  bool  $absolute
     * @param  bool  $navigate
     * @return void
     */
    #[Unexposed]
    public function redirectRoute($name, $parameters = [], $absolute = true, $navigate = false)
    {
        $this->hostRedirect(route($name, $parameters, $absolute), $navigate);
    }

    /**
     * @param  string  $name
     * @param  array<mixed>  $parameters
     * @param  bool  $absolute
     * @param  bool  $navigate
     * @return void
     */
    #[Unexposed]
    public function redirectAction($name, $parameters = [], $absolute = true, $navigate = false)
    {
        $this->hostRedirect(action($name, $parameters, $absolute), $navigate);
    }

    /**
     * @param  string  $default
     * @param  bool  $navigate
     * @return void
     */
    #[Unexposed]
    public function redirectIntended($default = '/', $navigate = false)
    {
        $this->hostRedirect(session()->pull('url.intended', $default), $navigate);
    }

    /**
     * @param  string  $event
     * @param  mixed  ...$params
     * @return HostDispatchedEvent
     */
    #[Unexposed]
    public function dispatch($event, ...$params)
    {
        return $this->hostDispatch($event, $params);
    }

    /**
     * @param  string  $expression
     * @param  mixed  ...$params
     * @return never
     */
    #[Unexposed]
    public function js($expression, ...$params)
    {
        $this->failLivewireOnlyMethod('js', 'Use a client-side condition or an action instead.');
    }

    /**
     * @param  string | null  $html
     * @return void
     */
    #[Unexposed]
    public function skipRender($html = null)
    {
        $this->hostSkipRender();
    }

    /**
     * @return never
     */
    #[Unexposed]
    public function stream(mixed ...$arguments)
    {
        $this->failLivewireOnlyMethod('stream');
    }

    /**
     * @param  array<string, mixed> | null  $rules
     * @param  array<string, string>  $messages
     * @param  array<string, string>  $attributes
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function validate($rules = null, $messages = [], $attributes = [])
    {
        return $this->hostValidate($rules, $messages, $attributes);
    }

    /**
     * @param  string  $field
     * @param  array<string, mixed> | null  $rules
     * @param  array<string, string>  $messages
     * @param  array<string, string>  $attributes
     * @param  array<string, mixed>  $dataOverrides
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function validateOnly($field, $rules = null, $messages = [], $attributes = [], $dataOverrides = [])
    {
        return $this->hostValidateOnly($field, $rules, $messages, $attributes);
    }

    /**
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function getRules()
    {
        return $this->hostGetRules();
    }

    /**
     * @return array<string, string>
     */
    protected function getMessages()
    {
        return $this->hostGetMessages();
    }

    /**
     * @return array<string, string>
     */
    protected function getValidationAttributes()
    {
        return $this->hostGetValidationAttributes();
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    protected function prepareForValidation($attributes)
    {
        return $attributes;
    }

    /**
     * @return MessageBag
     */
    #[Unexposed]
    public function getErrorBag()
    {
        return $this->hostGetErrorBag();
    }

    /**
     * @param  string  $name
     * @param  string  $message
     * @return void
     */
    #[Unexposed]
    public function addError($name, $message)
    {
        $this->hostAddError($name, $message);
    }

    /**
     * @param  string | array<string> | null  $field
     * @return void
     */
    #[Unexposed]
    public function resetErrorBag($field = null)
    {
        $this->hostResetErrorBag($field);
    }

    /**
     * @param  string | array<string> | null  $field
     * @return void
     */
    #[Unexposed]
    public function resetValidation($field = null)
    {
        $this->hostResetErrorBag($field);
    }

    /**
     * @param  array<string, mixed>  $values
     * @return void
     */
    #[Unexposed]
    public function fill($values)
    {
        foreach ($values as $property => $value) {
            data_set($this, $property, $value);
        }
    }

    /**
     * @param  string  $name
     * @return mixed
     */
    #[Unexposed]
    public function getPropertyValue($name)
    {
        return data_get($this, $name);
    }

    /**
     * @param  string  $property
     * @return mixed
     */
    #[Unexposed]
    public function __get($property)
    {
        $this->hostGet($property);
    }

    /**
     * @param  string  $property
     */
    public function __isset($property)
    {
        try {
            return $this->__get($property) !== null;
        } catch (Throwable) {
            return false;
        }
    }

    /**
     * @param  string  $method
     * @param  array<mixed>  $parameters
     * @return mixed
     */
    public function __call($method, $parameters)
    {
        throw new BadMethodCallException(sprintf('Method %s::%s does not exist.', static::class, $method));
    }
}
