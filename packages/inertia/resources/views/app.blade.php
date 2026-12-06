@php
    use Filament\Inertia\Assets\FrontendComponent;
    use Filament\Inertia\ComponentRegistry;
    use Filament\Inertia\FrontendBundle;
    use Filament\Support\Facades\FilamentAsset;
    use Illuminate\Support\Facades\Vite;

    $cspNonce = Vite::cspNonce();
    $panel = filament()->getCurrentOrDefaultPanel();
    $frontendFramework = FrontendBundle::current();

    // The bare specifiers an application's own components import (`react`, `@filament/react`…), mapped to the bundle's
    // shared entries, and the modules registered for this front end, by view name, for the registry to import.
    $importMap = [
        'imports' => collect(FrontendBundle::getSharedModules($frontendFramework))
            ->map(fn (string $id): string => FilamentAsset::getScriptSrc($id, 'filament/inertia'))
            ->all(),
    ];
    $componentModules = ComponentRegistry::getComponentModules($frontendFramework);
    $componentDevServer = FrontendComponent::getDevServer($frontendFramework);
@endphp

<!DOCTYPE html>
<html
    lang="{{ str_replace('_', '-', app()->getLocale()) }}"
    dir="{{ __('filament-panels::layout.direction') ?? 'ltr' }}"
    @class([
        'fi',
        'dark' => $panel->hasDarkMode() && $panel->isDarkModeForced(),
    ])
>
    <head>
        <meta charset="utf-8" />
        <meta name="csrf-token" content="{{ csrf_token() }}" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />

        @if ($favicon = $panel->getFavicon())
            <link rel="icon" href="{{ $favicon }}" />
        @endif

        <title inertia>{{ strip_tags($panel->getBrandName()) }}</title>

        @filamentStyles

        {{ $panel->getTheme()->getHtml() }}
        {{ $panel->getFontPreloadHtml() }}
        {{ $panel->getMonoFontPreloadHtml() }}
        {{ $panel->getSerifFontPreloadHtml() }}
        {{ $panel->getFontHtml() }}
        {{ $panel->getMonoFontHtml() }}
        {{ $panel->getSerifFontHtml() }}

        <style>
            :root {
                --font-family: '{!! $panel->getFontFamily() !!}';
                --font-family-mono: '{!! $panel->getMonoFontFamily() !!}';
                --font-family-serif: '{!! $panel->getSerifFontFamily() !!}';
                --sidebar-width: {{ $panel->getSidebarWidth() }};
                --sidebar-collapsed-width: {{ $panel->getCollapsedSidebarWidth() }};
                --default-theme-mode: {{ $panel->getDefaultThemeMode()->value }};
            }
        </style>

        {{ $panel->getThemeTokensHtml() }}

        <script @if (filled($cspNonce)) nonce="{{ $cspNonce }}" @endif>
            @if (! $panel->hasDarkMode())
                window.theme = 'light'
            @elseif ($panel->isDarkModeForced())
                window.theme = 'dark'
            @else
                window.theme = localStorage.getItem('filament:theme:mode') ?? @js($panel->getDefaultThemeMode()->value)
            @endif


            if (
                window.theme === 'dark' ||
                (window.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
            ) {
                document.documentElement.classList.add('dark')
            }
        </script>

        <script type="importmap" @if (filled($cspNonce)) nonce="{{ $cspNonce }}" @endif>
            {!! json_encode($importMap, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) !!}
        </script>

        @if ($componentDevServer)
            {{-- The Vite preset's dev server serves the application's components: its client reloads the page on a change. --}}
            <script type="module" src="{{ $componentDevServer['url'] . '/@' . 'vite/client' }}" @if (filled($cspNonce)) nonce="{{ $cspNonce }}" @endif></script>
        @endif

        @if (filled($componentModules))
            <script type="application/json" id="filament-inertia-component-modules">
                {!! json_encode($componentModules, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) !!}
            </script>
        @endif

        <script
            type="module"
            src="{{ FilamentAsset::getScriptSrc(FrontendBundle::getEntryAssetId($frontendFramework), 'filament/inertia') }}"
            @if (filled($cspNonce)) nonce="{{ $cspNonce }}" @endif
        ></script>

        @inertiaHead
    </head>

    <body class="fi-body fi-panel-{{ $panel->getId() }}">
        @inertia
    </body>
</html>
