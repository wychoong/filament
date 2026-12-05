<?php

namespace Filament\Inertia\Clusters;

use Filament\Clusters\Concerns\RendersCluster;
use Filament\Inertia\Pages\Page;

/**
 * The Inertia driver's `Cluster`. Its behaviour is in `Filament\Clusters\Concerns\RendersCluster`, shared by both drivers.
 */
class Cluster extends Page
{
    use RendersCluster;
}
