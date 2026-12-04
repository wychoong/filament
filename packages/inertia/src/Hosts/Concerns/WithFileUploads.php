<?php

namespace Filament\Inertia\Hosts\Concerns;

/**
 * Stands in for `Livewire\WithFileUploads` on the plain host. The Inertia driver will submit
 * files as plain multipart form data, so no temporary-upload methods are needed.
 */
trait WithFileUploads {}
