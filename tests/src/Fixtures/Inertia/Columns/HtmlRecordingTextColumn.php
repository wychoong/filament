<?php

namespace Filament\Tests\Fixtures\Inertia\Columns;

use Filament\Tables\Columns\TextColumn;

class HtmlRecordingTextColumn extends TextColumn
{
    public function toHtml(): string
    {
        HtmlRenderingRecorder::record($this->getName());

        return parent::toHtml();
    }
}
