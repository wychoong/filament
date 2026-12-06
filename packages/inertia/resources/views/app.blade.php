@php
    use Filament\Inertia\FrontendBundle;
    use Filament\Support\Facades\FilamentAsset;
    use Illuminate\Support\Facades\Vite;

    $cspNonce = Vite::cspNonce();
    $panel = filament()->getCurrentOrDefaultPanel();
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
        {{ $panel->getFontHtml() }}

        <style>
            :root {
                --font-family: '{!! $panel->getFontFamily() !!}';
                --sidebar-width: {{ $panel->getSidebarWidth() }};
                --sidebar-collapsed-width: {{ $panel->getCollapsedSidebarWidth() }};
                --default-theme-mode: {{ $panel->getDefaultThemeMode()->value }};
            }
        </style>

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

        <script
            type="module"
            src="{{ FilamentAsset::getScriptSrc(FrontendBundle::getEntryAssetId(FrontendBundle::current()), 'filament/inertia') }}"
            @if (filled($cspNonce)) nonce="{{ $cspNonce }}" @endif
        ></script>

        @inertiaHead
    </head>

    <body class="fi-body fi-panel-{{ $panel->getId() }}">
        @inertia
    </body>
</html>
