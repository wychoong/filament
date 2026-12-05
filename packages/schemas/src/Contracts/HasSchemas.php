<?php

namespace Filament\Schemas\Contracts;

use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Schemas\Components\Component;
use Filament\Schemas\Schema;
use Filament\Support\Contracts\TranslatableContentDriver;

interface HasSchemas
{
    /**
     * The host's unique ID for this request. Livewire components and Filament's host bases
     * (`Filament\Support\Hosts\Host`) both provide it.
     *
     * @return string
     */
    public function getId();

    /**
     * Dispatches a browser event from the host. Livewire components and Filament's host bases both
     * provide it.
     *
     * @param  string  $event
     * @param  mixed  ...$params
     * @return mixed
     */
    public function dispatch($event, ...$params);

    /**
     * @param  string  $url
     * @param  bool  $navigate
     * @return mixed
     */
    public function redirect($url, $navigate = false);

    /**
     * Validates one state path against the host's rules, as every host (a Livewire component or the Inertia
     * driver's component) can.
     *
     * @param  string  $field
     * @param  array<string, mixed> | null  $rules
     * @param  array<string, string>  $messages
     * @param  array<string, string>  $attributes
     * @param  array<string, mixed>  $dataOverrides
     * @return array<string, mixed>
     */
    public function validateOnly($field, $rules = null, $messages = [], $attributes = [], $dataOverrides = []);

    public function makeFilamentTranslatableContentDriver(): ?TranslatableContentDriver;

    public function getOldSchemaState(string $statePath): mixed;

    /**
     * @param  array<Component>  $skipComponentsChildContainersWhileSearching
     */
    public function getSchemaComponent(string $key, bool $withHidden = false, array $skipComponentsChildContainersWhileSearching = []): Component | Action | ActionGroup | null;

    public function getSchema(string $name): ?Schema;

    public function currentlyValidatingSchema(?Schema $schema): void;

    public function getDefaultTestingSchemaName(): ?string;
}
