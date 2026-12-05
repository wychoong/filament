<?php

namespace Filament\Tests\Fixtures\Inertia\Columns;

use Filament\Tables\Columns\IconColumn;

class HtmlRecordingIconColumn extends IconColumn
{
    public function toHtml(): string
    {
        HtmlRenderingRecorder::record($this->getName());

        return parent::toHtml();
    }
}
