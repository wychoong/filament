<?php

namespace Filament\Support\Hosts;

use BadMethodCallException;
use Filament\Support\Components\Attributes\Unexposed;
use Filament\Support\Hosts\Concerns\InteractsWithHostContext;
use Illuminate\Support\MessageBag;
use Livewire\Component;

/**
 * The host base when Livewire is installed. It belongs to the Livewire driver.
 *
 * In a Livewire request it is a normal `Livewire\Component`. When another driver sets a `HostContext`
 * (an Inertia request on a panel that uses `->react()`), the Livewire methods that Filament's traits
 * call are mapped to the driver-neutral host contract instead, so no Livewire runtime API is used.
 */
abstract class LivewireHost extends Component
{
    use InteractsWithHostContext;

    /**
     * @return string
     */
    #[Unexposed]
    public function getId()
    {
        if ($this->isDrivenOutsideLivewire()) {
            return $this->hostGetId();
        }

        return parent::getId();
    }

    /**
     * @return string
     */
    #[Unexposed]
    public function getName()
    {
        if ($this->isDrivenOutsideLivewire()) {
            return $this->hostGetName();
        }

        return parent::getName();
    }

    /**
     * @param  string  $url
     * @param  bool  $navigate
     * @return mixed
     */
    #[Unexposed]
    public function redirect($url, $navigate = false)
    {
        if ($this->isDrivenOutsideLivewire()) {
            $this->hostRedirect($url, $navigate);

            return;
        }

        return parent::redirect($url, $navigate);
    }

    /**
     * @param  string  $name
     * @param  array<mixed>  $parameters
     * @param  bool  $absolute
     * @param  bool  $navigate
     * @return mixed
     */
    #[Unexposed]
    public function redirectRoute($name, $parameters = [], $absolute = true, $navigate = false)
    {
        if ($this->isDrivenOutsideLivewire()) {
            $this->hostRedirect(route($name, $parameters, $absolute), $navigate);

            return;
        }

        return parent::redirectRoute($name, $parameters, $absolute, $navigate);
    }

    /**
     * @param  string  $default
     * @param  bool  $navigate
     * @return mixed
     */
    #[Unexposed]
    public function redirectIntended($default = '/', $navigate = false)
    {
        if ($this->isDrivenOutsideLivewire()) {
            $this->hostRedirect(session()->pull('url.intended', $default), $navigate);

            return;
        }

        return parent::redirectIntended($default, $navigate);
    }

    /**
     * @param  string  $name
     * @param  array<mixed>  $parameters
     * @param  bool  $absolute
     * @param  bool  $navigate
     * @return mixed
     */
    #[Unexposed]
    public function redirectAction($name, $parameters = [], $absolute = true, $navigate = false)
    {
        if ($this->isDrivenOutsideLivewire()) {
            $this->hostRedirect(action($name, $parameters, $absolute), $navigate);

            return;
        }

        return parent::redirectAction($name, $parameters, $absolute, $navigate);
    }

    /**
     * @param  string  $event
     * @param  mixed  ...$params
     * @return mixed
     */
    #[Unexposed]
    public function dispatch($event, ...$params)
    {
        if ($this->isDrivenOutsideLivewire()) {
            return $this->hostDispatch($event, $params);
        }

        return parent::dispatch($event, ...$params);
    }

    /**
     * @param  string  $expression
     * @param  mixed  ...$params
     * @return mixed
     */
    #[Unexposed]
    public function js($expression, ...$params)
    {
        if ($this->isDrivenOutsideLivewire()) {
            $this->failLivewireOnlyMethod('js', 'Use a client-side condition or an action instead.');
        }

        return parent::js($expression, ...$params);
    }

    /**
     * @param  string | null  $html
     * @return mixed
     */
    #[Unexposed]
    public function skipRender($html = null)
    {
        if ($this->isDrivenOutsideLivewire()) {
            $this->hostSkipRender();

            return;
        }

        return parent::skipRender($html);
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
        if ($this->isDrivenOutsideLivewire()) {
            return $this->hostValidate($rules, $messages, $attributes);
        }

        return parent::validate($rules, $messages, $attributes);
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
        if ($this->isDrivenOutsideLivewire()) {
            return $this->hostValidateOnly($field, $rules, $messages, $attributes);
        }

        return parent::validateOnly($field, $rules, $messages, $attributes, $dataOverrides);
    }

    /**
     * @return array<string, mixed>
     */
    #[Unexposed]
    public function getRules()
    {
        if ($this->isDrivenOutsideLivewire()) {
            return $this->hostGetRules();
        }

        return parent::getRules();
    }

    /**
     * @return MessageBag
     */
    #[Unexposed]
    public function getErrorBag()
    {
        if ($this->isDrivenOutsideLivewire()) {
            return $this->hostGetErrorBag();
        }

        return parent::getErrorBag();
    }

    /**
     * @param  string  $name
     * @param  string  $message
     * @return mixed
     */
    #[Unexposed]
    public function addError($name, $message)
    {
        if ($this->isDrivenOutsideLivewire()) {
            $this->hostAddError($name, $message);

            return;
        }

        return parent::addError($name, $message);
    }

    /**
     * @param  string | array<string> | null  $field
     * @return mixed
     */
    #[Unexposed]
    public function resetErrorBag($field = null)
    {
        if ($this->isDrivenOutsideLivewire()) {
            $this->hostResetErrorBag($field);

            return;
        }

        return parent::resetErrorBag($field);
    }

    /**
     * @param  string  $property
     * @return mixed
     */
    #[Unexposed]
    public function __get($property)
    {
        if ($this->isDrivenOutsideLivewire()) {
            $this->hostGet($property);
        }

        return parent::__get($property);
    }

    /**
     * @param  string  $method
     * @param  array<mixed>  $params
     * @return mixed
     */
    #[Unexposed]
    public function __call($method, $params)
    {
        if ($this->isDrivenOutsideLivewire()) {
            throw new BadMethodCallException(sprintf('Method %s::%s does not exist.', static::class, $method));
        }

        return parent::__call($method, $params);
    }
}
