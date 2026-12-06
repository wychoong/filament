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
     * The tokens `tokens()` accepts, each with the CSS variable it sets. Their defaults are in Filament's CSS
     * (`packages/support/resources/css/base.css`), for light and dark.
     *
     * @var array<string, string>
     */
    public const COLOR_TOKENS = [
        'background' => '--background',
        'card' => '--card',
    ];

    /**
     * How `--radius-sm`, `--radius-md`, `--radius-lg` and `--radius-xl` follow from the radius: the ratios of Filament's
     * defaults (0.25rem, 0.375rem, 0.5rem and 0.75rem), so `radius('lg')` gives exactly the default radii.
     *
     * @var array<string, float>
     */
    protected const RADIUS_RATIOS = [
        'sm' => 0.5,
        'md' => 0.75,
        'lg' => 1.0,
        'xl' => 1.5,
    ];

    protected string | Closure | null $radius = null;

    protected string | Closure | null $density = null;

    /**
     * @var array<array{light: array<string, string> | Closure, dark: array<string, string> | Closure | null}>
     */
    protected array $tokens = [];

    /**
     * The corner radius of buttons, inputs, sections, modals and the rest: a CSS length for the default (`lg`) radius,
     * or one of `none`, `sm`, `md`, `lg` (the default), `xl` and `full`.
     */
    public function radius(string | Closure | null $radius): static
    {
        $this->radius = $radius;

        return $this;
    }

    /**
     * How much room the interface takes: `compact`, `default` or `comfortable`, or a CSS length for Tailwind's spacing
     * step (default `0.25rem`). Every padding, gap, margin and size from Filament's spacing scale follows it, icons and
     * control heights included; font sizes do not.
     */
    public function density(string | Closure | null $density): static
    {
        $this->density = $density;

        return $this;
    }

    /**
     * Surface colours, by token name (`background`: the page; `card`: sections, tables, modals, dropdowns, widgets,
     * the top bar and the sidebar). Light values apply in light mode only, `$dark` values in dark mode only; a token not
     * given for a mode keeps Filament's default there. Calls add to each other, later values winning.
     *
     * @param  array<string, string> | Closure  $tokens
     * @param  array<string, string> | Closure | null  $dark
     */
    public function tokens(array | Closure $tokens, array | Closure | null $dark = null): static
    {
        if (is_array($tokens)) {
            $this->validateColorTokens($tokens);
        }

        if (is_array($dark)) {
            $this->validateColorTokens($dark);
        }

        $this->tokens[] = [
            'light' => $tokens,
            'dark' => $dark,
        ];

        return $this;
    }

    public function getRadius(): ?string
    {
        $radius = $this->evaluate($this->radius);

        if (blank($radius)) {
            return null;
        }

        return $this->validateTokenValue('radius', static::RADII[$radius] ?? $radius);
    }

    public function getDensity(): ?string
    {
        $density = $this->evaluate($this->density);

        if (blank($density)) {
            return null;
        }

        return $this->validateTokenValue('density', static::DENSITIES[$density] ?? $density);
    }

    /**
     * @return array<string, string>
     */
    public function getTokens(): array
    {
        return $this->getColorTokens('light');
    }

    /**
     * @return array<string, string>
     */
    public function getDarkTokens(): array
    {
        return $this->getColorTokens('dark');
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
    protected function getColorTokens(string $mode): array
    {
        $tokens = [];

        foreach ($this->tokens as $set) {
            $values = $this->evaluate($set[$mode]) ?? [];

            $this->validateColorTokens($values);

            $tokens = [
                ...$tokens,
                ...array_filter($values, filled(...)),
            ];
        }

        return $tokens;
    }

    /**
     * @param  array<mixed>  $tokens
     */
    protected function validateColorTokens(array $tokens): void
    {
        foreach ($tokens as $name => $value) {
            if (! array_key_exists($name, static::COLOR_TOKENS)) {
                throw new InvalidArgumentException('The theme token [' . $name . '] does not exist. The tokens are: [' . implode(', ', array_keys(static::COLOR_TOKENS)) . ']. Set the radius with [radius()], the density with [density()], fonts with [font()] and the palette with [colors()].');
            }

            if (filled($value)) {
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
