<?php

namespace Filament\Panel\Concerns;

use Closure;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\HtmlString;
use InvalidArgumentException;

/**
 * Theming tokens: CSS variables set from PHP and emitted in the panel's layout (Livewire) or root view (Inertia), read
 * by Filament's shipped CSS, so a panel's look changes without a CSS or JavaScript build. Nothing is emitted for a
 * token that is not set, so a panel that sets none renders exactly as before.
 */
trait HasThemeTokens
{
    /**
     * Named radii: the value of `--radius-lg`, from which `--radius-sm`, `--radius-md` and `--radius-xl` are derived.
     *
     * @var array<string, string>
     */
    public const RADII = [
        'none' => '0rem',
        'sm' => '0.25rem',
        'md' => '0.375rem',
        'lg' => '0.5rem',
        'xl' => '0.75rem',
        'full' => '9999px',
    ];

    /**
     * Named densities: the value of Tailwind's `--spacing`, the step every spacing and sizing utility is a multiple of.
     *
     * @var array<string, string>
     */
    public const DENSITIES = [
        'compact' => '0.2rem',
        'default' => '0.25rem',
        'comfortable' => '0.3rem',
    ];

    /**
     * The colour tokens `tokens()` accepts, each with the CSS variable it sets. They can differ between light and dark
     * mode. Their defaults are in Filament's CSS (`packages/support/resources/css/base.css`), for light and dark.
     *
     * @var array<string, string>
     */
    public const COLOR_TOKENS = [
        'background' => '--background',
        'card' => '--card',
    ];

    /**
     * The tokens that apply to both modes, so they are only accepted in the first array of `tokens()`: `radius` (a name
     * from `RADII` or a CSS length for `--radius-lg`) and `density` (a name from `DENSITIES` or a CSS length for
     * Tailwind's `--spacing`).
     *
     * @var array<int, string>
     */
    public const MODE_INDEPENDENT_TOKENS = [
        'radius',
        'density',
    ];

    /**
     * How `--radius-sm`, `--radius-md`, `--radius-lg` and `--radius-xl` follow from the radius: the ratios of Filament's
     * defaults (0.25rem, 0.375rem, 0.5rem and 0.75rem), so the `lg` radius gives exactly the default radii.
     *
     * @var array<string, float>
     */
    protected const RADIUS_RATIOS = [
        'sm' => 0.5,
        'md' => 0.75,
        'lg' => 1.0,
        'xl' => 1.5,
    ];

    /**
     * @var array<array{light: array<string, string | Closure | null> | Closure, dark: array<string, string | Closure | null> | Closure | null}>
     */
    protected array $tokens = [];

    /**
     * The panel's theming tokens, by name:
     *
     * - `radius`: the corner radius of buttons, inputs, sections, modals and the rest: one of `none`, `sm`, `md`,
     *   `lg` (the default), `xl` and `full`, or a CSS length for the default (`lg`) radius;
     * - `density`: how much room the interface takes: `compact`, `default` or `comfortable`, or a CSS length for
     *   Tailwind's spacing step (default `0.25rem`). Every padding, gap, margin and size from Filament's spacing scale
     *   follows it, icons and control heights included; font sizes do not;
     * - `background`: the page's colour;
     * - `card`: the colour of sections, tables, modals, dropdowns, widgets, the top bar and the sidebar.
     *
     * The first array applies in light mode (and, for `radius` and `density`, in both modes); `$dark` holds the colour
     * tokens' dark mode values. A colour token not given for a mode keeps Filament's default there. Calls add to each
     * other, later values winning. The whole array, or any value in it, may be a closure.
     *
     * @param  array<string, string | Closure | null> | Closure  $tokens
     * @param  array<string, string | Closure | null> | Closure | null  $dark
     */
    public function tokens(array | Closure $tokens, array | Closure | null $dark = null): static
    {
        if (is_array($tokens)) {
            $this->validateTokenNames($tokens, isDark: false);
        }

        if (is_array($dark)) {
            $this->validateTokenNames($dark, isDark: true);
        }

        $this->tokens[] = [
            'light' => $tokens,
            'dark' => $dark,
        ];

        return $this;
    }

    public function getRadius(): ?string
    {
        $radius = $this->getTokens()['radius'] ?? null;

        if (blank($radius)) {
            return null;
        }

        return static::RADII[$radius] ?? $radius;
    }

    public function getDensity(): ?string
    {
        $density = $this->getTokens()['density'] ?? null;

        if (blank($density)) {
            return null;
        }

        return static::DENSITIES[$density] ?? $density;
    }

    /**
     * The tokens of the first array of `tokens()` (light mode, and the mode-independent ones), with closures evaluated.
     *
     * @return array<string, string>
     */
    public function getTokens(): array
    {
        return $this->getTokensForMode('light');
    }

    /**
     * The dark mode values of the colour tokens, with closures evaluated.
     *
     * @return array<string, string>
     */
    public function getDarkTokens(): array
    {
        return $this->getTokensForMode('dark');
    }

    /**
     * The CSS variables the tokens set, by scope: `:root` for those that apply in both modes, light and dark values
     * apart. Empty when no token is set.
     *
     * @return array{root: array<string, string>, light: array<string, string>, dark: array<string, string>}
     */
    public function getThemeTokenVariables(): array
    {
        $root = [];

        if (filled($radius = $this->getRadius())) {
            foreach (static::RADIUS_RATIOS as $step => $ratio) {
                $root["--radius-{$step}"] = ($ratio === 1.0) ? $radius : "calc({$radius} * {$ratio})";
            }
        }

        if (filled($density = $this->getDensity())) {
            $root['--spacing'] = $density;
        }

        $variables = fn (array $tokens): array => collect($tokens)
            ->only(array_keys(static::COLOR_TOKENS))
            ->mapWithKeys(fn (string $value, string $name): array => [static::COLOR_TOKENS[$name] => $value])
            ->all();

        return [
            'root' => $root,
            'light' => $variables($this->getTokens()),
            'dark' => $variables($this->getDarkTokens()),
        ];
    }

    /**
     * @internal Never call or override this method. It is not part of the public API and may change in minor and patch releases.
     *
     * One `<style>` block with the tokens' CSS variables, rendered by the Livewire layout and the Inertia root view after
     * Filament's stylesheets, or nothing when no token is set. Light values are scoped to `:root:not(.dark)` and dark
     * ones to `.dark`, the class dark mode puts on `<html>`, so each mode keeps Filament's default for a token it was
     * not given.
     */
    public function getThemeTokensHtml(): Htmlable
    {
        $variables = $this->getThemeTokenVariables();

        $rules = collect([
            ':root' => $variables['root'],
            ':root:not(.dark)' => $variables['light'],
            '.dark' => $variables['dark'],
        ])
            ->filter()
            ->map(fn (array $declarations, string $selector): string => $selector . ' { ' . collect($declarations)
                ->map(fn (string $value, string $name): string => "{$name}: {$value};")
                ->implode(' ') . ' }')
            ->implode("\n    ");

        if (blank($rules)) {
            return new HtmlString('');
        }

        $nonce = Vite::cspNonce();
        $nonceAttribute = filled($nonce) ? ' nonce="' . e($nonce) . '"' : '';

        return new HtmlString(<<<HTML
        <style{$nonceAttribute}>
            {$rules}
        </style>
        HTML);
    }

    /**
     * @return array<string, string>
     */
    protected function getTokensForMode(string $mode): array
    {
        $tokens = [];

        foreach ($this->tokens as $set) {
            $values = $this->evaluate($set[$mode]) ?? [];

            $this->validateTokenNames($values, isDark: $mode === 'dark');

            foreach ($values as $name => $value) {
                $value = $this->evaluate($value);

                if (blank($value)) {
                    continue;
                }

                $tokens[$name] = $this->validateTokenValue($name, $value);
            }
        }

        return $tokens;
    }

    /**
     * @param  array<mixed>  $tokens
     */
    protected function validateTokenNames(array $tokens, bool $isDark): void
    {
        foreach ($tokens as $name => $value) {
            if ($isDark && in_array($name, static::MODE_INDEPENDENT_TOKENS, strict: true)) {
                throw new InvalidArgumentException('The theme token [' . $name . '] applies to both light and dark mode, so it cannot be given in [dark]. Give it in the first array of [tokens()].');
            }

            if ((! array_key_exists($name, static::COLOR_TOKENS)) && (! in_array($name, static::MODE_INDEPENDENT_TOKENS, strict: true))) {
                throw new InvalidArgumentException('The theme token [' . $name . '] does not exist. The tokens are: [' . implode(', ', [...static::MODE_INDEPENDENT_TOKENS, ...array_keys(static::COLOR_TOKENS)]) . ']. Set fonts with [font()] and the palette with [colors()].');
            }

            if (filled($value) && (! $value instanceof Closure)) {
                $this->validateTokenValue($name, $value);
            }
        }
    }

    protected function validateTokenValue(string $name, mixed $value): string
    {
        if ((! is_string($value)) || preg_match('/[;{}<>\\\\]/', $value) || str_contains($value, '/*')) {
            throw new InvalidArgumentException('The value of the theme token [' . $name . '] must be a CSS value, without [;], [{], [}], [<], [>], [\\] or comments, but [' . (is_string($value) ? $value : get_debug_type($value)) . '] was given.');
        }

        return $value;
    }
}
