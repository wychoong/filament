/**
 * A Vite plugin that builds an application's (or a plugin's) own Filament components, and only them, as ES modules
 * that run on the prebuilt bundle's React or Vue (round 10). Import it from the package, it is not on npm:
 *
 *     // vite.config.js
 *     import { defineConfig } from 'vite'
 *     import filamentComponents from './vendor/filament/inertia/resources/js/vite/filament-components.js'
 *
 *     export default defineConfig({
 *         plugins: [filamentComponents({ framework: 'react' })],
 *     })
 *
 * For Vue, add `@vitejs/plugin-vue` before it (`plugins: [vue(), filamentComponents({ framework: 'vue' })]`); for
 * React no plugin is needed, Vite's own transform compiles JSX with the automatic runtime.
 *
 * - Every file matching `input` (default `resources/js/filament/*.{jsx,tsx}` for React, `*.vue` for Vue) is an entry,
 *   emitted as `[name].js` in `outDir` (default `public/filament/components/{framework}`). Register each one in PHP:
 *   `ReactComponent::make('acme.rating', public_path('filament/components/react/rating.js'))`.
 * - The specifiers the root view's import map provides (`react`, `react/jsx-runtime`, `react-dom`,
 *   `@inertiajs/react`, `@filament/react`; `vue`, `@inertiajs/vue3`, `@filament/vue`) are external, so nothing from
 *   Filament or its `node_modules` is compiled: React or Vue, Inertia and Filament's contexts are the bundle's own.
 * - Code two entries share goes to `chunks/` beside them, imported relatively, so keep the directory together (it is
 *   served from `public/` as it is).
 *
 * Plain esbuild works as well; the contract is only "an ES module with those specifiers external":
 *
 *     esbuild resources/js/filament/rating.tsx --bundle --format=esm --jsx=automatic --minify \
 *         --external:react --external:react/jsx-runtime --external:react-dom --external:@filament/react \
 *         --outdir=public/filament/components/react
 */
import { globSync } from 'node:fs'
import { basename, extname, resolve } from 'node:path'

/** The specifiers each front end's import map provides (see `Filament\Inertia\FrontendBundle::getSharedModules()`). */
export const sharedModules = {
    react: [
        'react',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'react-dom',
        'react-dom/client',
        '@inertiajs/react',
        '@filament/react',
    ],
    vue: ['vue', '@inertiajs/vue3', '@filament/vue'],
}

const defaultInputs = {
    react: 'resources/js/filament/*.{jsx,tsx}',
    vue: 'resources/js/filament/*.vue',
}

/**
 * @param {{
 *     framework?: 'react' | 'vue',
 *     input?: string | string[] | Record<string, string>,
 *     outDir?: string,
 *     root?: string,
 * }} [options]
 */
export default function filamentComponents(options = {}) {
    const framework = options.framework ?? 'react'

    if (!sharedModules[framework]) {
        throw new Error(
            `Filament has no [${framework}] front end: use 'react' or 'vue'.`,
        )
    }

    const externals = sharedModules[framework]

    const isExternal = (id) => externals.includes(id)

    return {
        name: 'filament-components',

        config(config) {
            const root = resolve(options.root ?? config.root ?? process.cwd())
            const input = resolveInput(
                options.input ?? defaultInputs[framework],
                root,
            )

            if (Object.keys(input).length === 0) {
                throw new Error(
                    `No Filament components match ${JSON.stringify(options.input ?? defaultInputs[framework])} in ${root}.`,
                )
            }

            return {
                publicDir: false,
                ...(framework === 'react'
                    ? {
                          oxc: {
                              jsx: {
                                  runtime: 'automatic',
                                  importSource: 'react',
                              },
                          },
                      }
                    : {}),
                define: {
                    'process.env.NODE_ENV': JSON.stringify('production'),
                },
                build: {
                    outDir:
                        options.outDir ??
                        `public/filament/components/${framework}`,
                    emptyOutDir: true,
                    copyPublicDir: false,
                    manifest: false,
                    target: 'es2022',
                    rolldownOptions: {
                        input,
                        external: isExternal,
                        preserveEntrySignatures: 'exports-only',
                        output: {
                            format: 'es',
                            entryFileNames: '[name].js',
                            chunkFileNames: 'chunks/[name]-[hash].js',
                            assetFileNames: '[name][extname]',
                        },
                    },
                },
            }
        },
    }
}

/**
 * Entry name → file: a glob (or several) is expanded, each file named after its base name.
 */
function resolveInput(input, root) {
    if (input && typeof input === 'object' && !Array.isArray(input)) {
        return Object.fromEntries(
            Object.entries(input).map(([name, file]) => [
                name,
                resolve(root, file),
            ]),
        )
    }

    const files = (Array.isArray(input) ? input : [input]).flatMap((pattern) =>
        globSync(pattern, { cwd: root }).map((file) => resolve(root, file)),
    )

    return Object.fromEntries(
        files.sort().map((file) => [basename(file, extname(file)), file]),
    )
}
