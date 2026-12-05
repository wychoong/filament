<?php

namespace Filament\Support\Frontend;

use BackedEnum;
use Filament\Support\Contracts\HasLabel;
use Filament\Support\Enums\IconSize;
use Filament\Support\Uploads\TemporaryUploadedFile;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\View\ComponentAttributeBag;
use JsonSerializable;
use Stringable;
use UnitEnum;

/**
 * Helpers for turning PHP values into the plain values a JavaScript front end renders.
 */
class Frontend
{
    /**
     * Text is sent as a string, and `Htmlable` text as `['html' => ...]`, so the front end
     * only renders HTML that the developer marked as safe.
     *
     * @return string | array{html: string} | null
     */
    public static function text(mixed $value): string | array | null
    {
        if ($value instanceof Htmlable) {
            return ['html' => $value->toHtml()];
        }

        if ($value instanceof HasLabel) {
            return static::text($value->getLabel());
        }

        if ($value instanceof BackedEnum) {
            return (string) $value->value;
        }

        if ($value instanceof UnitEnum) {
            return $value->name;
        }

        if (blank($value)) {
            return null;
        }

        return (string) $value;
    }

    /**
     * The `class` and `style` of an attribute bag built with the same helpers as the Blade output, such as
     * the `fi-*` colour classes and CSS variables of `color()`. Other attributes are not sent.
     *
     * @return array{class: ?string, style: ?string}
     */
    public static function attributes(ComponentAttributeBag $attributes): array
    {
        return [
            'class' => filled($class = trim((string) $attributes->get('class'))) ? preg_replace('/\s+/', ' ', $class) : null,
            'style' => filled($style = $attributes->get('style')) ? (string) $style : null,
        ];
    }

    /**
     * @param  string | array<string> | null  $alias
     */
    public static function icon(string | BackedEnum | Htmlable | null $icon, string | array | null $alias = null, ?IconSize $size = null): ?string
    {
        return app(IconRegistry::class)->register($icon, $alias, $size);
    }

    /**
     * @param  string | array<int | string, string | int> | null  $color
     */
    public static function color(string | array | null $color): ?string
    {
        return is_string($color) ? $color : null;
    }

    /**
     * Keeps a value only if it is plain data, so objects are never sent by accident.
     */
    public static function value(mixed $value): mixed
    {
        if ($value instanceof BackedEnum) {
            return $value->value;
        }

        if (is_array($value)) {
            return array_map(static::value(...), $value);
        }

        if (is_scalar($value) || ($value === null)) {
            return $value;
        }

        // A temporary upload is a file (`Stringable` as its path), but is sent as the reference its driver gives it.
        if (($value instanceof TemporaryUploadedFile) && ($value instanceof JsonSerializable)) {
            return $value->jsonSerialize();
        }

        if ($value instanceof Stringable) {
            return (string) $value;
        }

        if ($value instanceof JsonSerializable) {
            return $value->jsonSerialize();
        }

        return null;
    }

    /**
     * Whether a value is plain data (scalars, `null`, and arrays of them) that can be sent as it is.
     */
    public static function isPlainData(mixed $value): bool
    {
        if (is_scalar($value) || ($value === null)) {
            return true;
        }

        if (! is_array($value)) {
            return false;
        }

        foreach ($value as $item) {
            if (! static::isPlainData($item)) {
                return false;
            }
        }

        return true;
    }
}
