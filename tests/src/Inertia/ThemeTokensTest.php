<?php

use Filament\Facades\Filament;
use Filament\FontProviders\LocalFontProvider;
use Filament\Inertia\ComponentRegistry;
use Filament\Panel;
use Filament\Tests\Fixtures\Models\User;
use Filament\Tests\Inertia\InertiaTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Vite;

uses(InertiaTestCase::class);

beforeEach(function (): void {
    $this->actingAs(User::factory()->create());
});

afterEach(function (): void {
    ComponentRegistry::flush();
});

/**
 * A page of each driver and front end: the Livewire panel's section page, and the React and Vue fixture panels'
 * page with a section and inputs.
 *
 * @return array<string, array{string, string}>
 */
dataset('theme token panels', fn (): array => [
    'livewire' => ['admin', '/section-browser-test'],
    'react' => ['react', '/react/spike'],
    'vue' => ['vue', '/vue/spike'],
]);

function themedPanel(string $panel): Panel
{
    return Filament::getPanel($panel);
}

it('emits no theme token variables by default', function (string $panel, string $url): void {
    $html = $this->get($url)->assertSuccessful()->getContent();

    expect($html)
        ->not->toContain(':root:not(.dark)')
        ->not->toContain('--radius-lg:')
        ->not->toContain('--spacing:')
        ->not->toContain('--card:')
        ->and(themedPanel($panel)->getThemeTokensHtml()->toHtml())->toBe('');
})->with('theme token panels');

it('emits the radius, the density and the surface colours as CSS variables', function (string $panel, string $url): void {
    themedPanel($panel)
        ->tokens(
            ['radius' => 'xl', 'density' => 'compact', 'background' => 'oklch(0.97 0.01 80)', 'card' => '#fffdf8'],
            dark: ['card' => 'oklch(0.25 0.02 260)'],
        );

    $html = $this->get($url)->assertSuccessful()->getContent();

    expect($html)
        ->toContain(':root { --radius-sm: calc(0.75rem * 0.5); --radius-md: calc(0.75rem * 0.75); --radius-lg: 0.75rem; --radius-xl: calc(0.75rem * 1.5); --spacing: 0.2rem; }')
        ->toContain(':root:not(.dark) { --background: oklch(0.97 0.01 80); --card: #fffdf8; }')
        ->toContain('.dark { --card: oklch(0.25 0.02 260); }');

    // After Filament's stylesheets, so the variables win over the defaults in its CSS.
    expect(strpos($html, '--radius-lg: 0.75rem'))->toBeGreaterThan(strpos($html, '--primary-500:'));
})->with('theme token panels');

it('reproduces the default radii with the `lg` radius', function (): void {
    $variables = themedPanel('react')->tokens(['radius' => 'lg'])->getThemeTokenVariables()['root'];

    expect($variables)->toBe([
        '--radius-sm' => 'calc(0.5rem * 0.5)',
        '--radius-md' => 'calc(0.5rem * 0.75)',
        '--radius-lg' => '0.5rem',
        '--radius-xl' => 'calc(0.5rem * 1.5)',
    ]);
});

it('accepts CSS lengths and closures', function (): void {
    $panel = themedPanel('react')
        ->tokens(['radius' => fn (): string => '3px', 'density' => '0.22rem'])
        ->tokens(fn (): array => ['card' => 'white'], dark: fn (): array => ['background' => 'black'])
        ->tokens(['card' => 'ivory']);

    expect($panel->getRadius())->toBe('3px')
        ->and($panel->getDensity())->toBe('0.22rem')
        ->and($panel->getTokens())->toBe(['radius' => '3px', 'density' => '0.22rem', 'card' => 'ivory'])
        ->and($panel->getDarkTokens())->toBe(['background' => 'black']);
});

it('lets a later call replace the radius and the density', function (): void {
    $panel = themedPanel('react')
        ->tokens(['radius' => 'xl', 'density' => 'compact'])
        ->tokens(['radius' => 'none']);

    expect($panel->getRadius())->toBe('0rem')
        ->and($panel->getDensity())->toBe('0.2rem');
});

it('emits a dark value only for dark mode, and a light value only for light mode', function (): void {
    $variables = themedPanel('react')
        ->tokens([], dark: ['background' => '#000'])
        ->getThemeTokenVariables();

    expect($variables)->toBe([
        'root' => [],
        'light' => [],
        'dark' => ['--background' => '#000'],
    ]);
});

it('rejects an unknown token name', function (): void {
    expect(fn () => themedPanel('react')->tokens(['surface' => '#fff']))
        ->toThrow(InvalidArgumentException::class, 'The theme token [surface] does not exist. The tokens are: [radius, density, background, card].');

    expect(fn () => themedPanel('react')->tokens([], dark: ['border' => '#fff']))
        ->toThrow(InvalidArgumentException::class, 'The theme token [border] does not exist.');

    // A closure is checked when it is evaluated.
    expect(fn () => themedPanel('react')->tokens(fn (): array => ['shadow' => '1rem'])->getTokens())
        ->toThrow(InvalidArgumentException::class, 'The theme token [shadow] does not exist.');
});

it('rejects the radius and the density in dark mode, as they apply to both modes', function (): void {
    expect(fn () => themedPanel('react')->tokens([], dark: ['radius' => '1rem']))
        ->toThrow(InvalidArgumentException::class, 'The theme token [radius] applies to both light and dark mode, so it cannot be given in [dark].');

    // A closure is checked when it is evaluated.
    expect(fn () => themedPanel('react')->tokens([], dark: fn (): array => ['density' => 'compact'])->getDarkTokens())
        ->toThrow(InvalidArgumentException::class, 'The theme token [density] applies to both light and dark mode, so it cannot be given in [dark].');
});

it('rejects a value that would end the CSS declaration', function (): void {
    expect(fn () => themedPanel('react')->tokens(['card' => 'red; } body { display: none']))
        ->toThrow(InvalidArgumentException::class, 'The value of the theme token [card] must be a CSS value');

    expect(fn () => themedPanel('react')->tokens(['radius' => '1rem</style>']))
        ->toThrow(InvalidArgumentException::class, 'The value of the theme token [radius] must be a CSS value');

    // A value from a closure is checked when it is evaluated.
    expect(fn () => themedPanel('react')->tokens(['density' => fn (): string => '1rem; color: red'])->getDensity())
        ->toThrow(InvalidArgumentException::class, 'The value of the theme token [density] must be a CSS value');
});

it('renders the CSP nonce on the theme token style block', function (string $panel, string $url): void {
    Vite::useCspNonce('abc123');

    themedPanel($panel)->tokens(['radius' => 'none']);

    expect($this->get($url)->assertSuccessful()->getContent())
        ->toContain("<style nonce=\"abc123\">\n    :root { --radius-sm: calc(0rem * 0.5);");
})->with('theme token panels');

it('sets the mono and serif font families in the Inertia root view, as the Livewire layout does', function (): void {
    themedPanel('react')->monoFont('JetBrains Mono', provider: LocalFontProvider::class);

    expect($this->get('/react/spike')->assertSuccessful()->getContent())
        ->toContain("--font-family-mono: 'JetBrains Mono';")
        ->toContain("--font-family-serif: 'ui-serif';");
});

it('changes the computed styles in the browser, in light and dark mode', function (string $panel, string $url): void {
    Artisan::call('filament:assets');

    themedPanel($panel)
        ->font('Georgia', provider: LocalFontProvider::class)
        ->tokens(
            ['radius' => '1rem', 'density' => 'compact', 'background' => 'rgb(250, 240, 230)', 'card' => 'rgb(255, 250, 245)'],
            dark: ['background' => 'rgb(10, 20, 30)', 'card' => 'rgb(20, 30, 40)'],
        );

    $style = fn (string $selector, string $property): string => "getComputedStyle(document.querySelector('{$selector}')).getPropertyValue('{$property}')";

    $page = visit($url);

    $page
        ->assertScript($style('.fi-input-wrp', 'border-top-left-radius'), '16px')
        ->assertScript($style('.fi-section', 'border-top-left-radius'), '24px')
        ->assertScript($style('.fi-body', 'background-color'), 'rgb(250, 240, 230)')
        ->assertScript($style('.fi-section', 'background-color'), 'rgb(255, 250, 245)')
        ->assertScript($style('.fi-body', 'font-family') . '.startsWith("Georgia")', true)
        // `--spacing` 0.2rem instead of 0.25rem: a 9-step control is 28.8px high instead of 36px.
        ->assertScript('Math.round(parseFloat(' . $style('.fi-input-wrp', 'height') . '))', 29)
        ->assertScript($style('.fi-section-content', 'padding-left'), '19.2px');

    $page->inDarkMode()
        ->assertScript($style('.fi-body', 'background-color'), 'rgb(10, 20, 30)')
        ->assertScript($style('.fi-section', 'background-color'), 'rgb(20, 30, 40)');
})->with('theme token panels')->group('browser');

it('keeps the default computed styles without tokens', function (string $panel, string $url): void {
    Artisan::call('filament:assets');

    $style = fn (string $selector, string $property): string => "getComputedStyle(document.querySelector('{$selector}')).getPropertyValue('{$property}')";

    $page = visit($url);

    $page
        ->assertScript($style('.fi-input-wrp', 'border-top-left-radius'), '8px')
        ->assertScript($style('.fi-section', 'border-top-left-radius'), '12px')
        ->assertScript($style('.fi-section', 'background-color'), 'rgb(255, 255, 255)')
        ->assertScript($style('.fi-input-wrp', 'height'), '36px')
        ->assertScript($style('.fi-body', 'font-family') . '.startsWith(\'"Inter Variable"\')', true);

    // The default dark card is the palette's `gray-900`, as before the token.
    $page->inDarkMode()
        ->assertScript("(() => { const probe = document.createElement('div'); probe.style.backgroundColor = 'var(--gray-900)'; document.body.append(probe); return getComputedStyle(probe).backgroundColor === getComputedStyle(document.querySelector('.fi-section')).backgroundColor })()", true);
})->with('theme token panels')->group('browser');
