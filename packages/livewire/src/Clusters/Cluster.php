<?php

namespace Filament\Livewire\Clusters;

use Filament\Clusters\Concerns\RendersCluster;
use Filament\Livewire\Pages\Page;

/**
 * The Livewire driver's `Cluster`. Its behaviour is in `Filament\Clusters\Concerns\RendersCluster`, shared by both drivers.
 */
class Cluster extends Page
{
    use RendersCluster;
}

// Defines the older name of this class (`Filament\Clusters\Cluster`), which type declarations in applications use.
class_exists(\Filament\Clusters\Cluster::class);
