<?php

namespace Filament\Support\Frontend;

use BackedEnum;
use Filament\Support\Enums\IconSize;
use Illuminate\Contracts\Support\Htmlable;

use function Filament\Support\generate_icon_html;

/**
 * Collects the icons a JavaScript front end needs for one response.
 *
 * Icons are resolved on the server with `generate_icon_html()`, so every Blade Icons set and icon alias
 * keeps working, and each icon is sent once per response however many components use it. Serialised
 * components refer to icons by key; the front end adds the `fi-icon` and size classes itself.
 */
class IconRegistry
{
    /**
     * @var array<string, array<string, mixed>>
     */
    protected array $icons = [];

    /**
     * @param  string | array<string> | null  $alias
     */
    public function register(string | BackedEnum | Htmlable | null $icon, string | array | null $alias = null, ?IconSize $size = null): ?string
    {
        $html = generate_icon_html($icon, $alias, size: $size ?? IconSize::Medium)?->toHtml();

        if (blank($html)) {
            return null;
        }

        $html = trim($html);
        $key = substr(md5($html), 0, 12);

        if (isset($this->icons[$key])) {
            return $key;
        }

        if (($icon instanceof Htmlable) || str_starts_with($html, '<span')) {
            $this->icons[$key] = [
                'type' => 'html',
                'content' => preg_match('/^<span[^>]*>(.*)<\/span>$/s', $html, $matches) ? trim($matches[1]) : $html,
            ];
        } elseif (preg_match('/^<img[^>]*src="([^"]*)"/', $html, $matches)) {
            $this->icons[$key] = ['type' => 'img', 'src' => html_entity_decode($matches[1])];
        } elseif (preg_match('/^<svg([^>]*)>(.*)<\/svg>$/s', $html, $matches)) {
            $attributes = [];

            preg_match_all('/([a-zA-Z_:][-a-zA-Z0-9_:.]*)="([^"]*)"/', $matches[1], $attributeMatches, PREG_SET_ORDER);

            foreach ($attributeMatches as [, $name, $value]) {
                if ($name === 'class') {
                    continue;
                }

                $attributes[$name] = html_entity_decode($value);
            }

            $this->icons[$key] = ['type' => 'svg', 'attributes' => $attributes, 'content' => trim($matches[2])];
        } else {
            $this->icons[$key] = ['type' => 'html', 'content' => $html];
        }

        return $key;
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public function all(): array
    {
        return $this->icons;
    }
}
