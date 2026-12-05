<?php

namespace Filament\Tests\Fixtures\Inertia\Columns;

/**
 * Records which columns were rendered to HTML, so a test can prove that a request rendered no column
 * through `toHtml()`. Bind `TextColumn` and `IconColumn` to the recording subclasses to use it.
 */
class HtmlRenderingRecorder
{
    /**
     * @var array<string>
     */
    public static array $renderedColumns = [];

    public static function record(string $columnName): void
    {
        static::$renderedColumns[] = $columnName;
    }

    public static function flush(): void
    {
        static::$renderedColumns = [];
    }
}
