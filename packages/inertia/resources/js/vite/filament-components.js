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
import { globSync, rmSync, writeFileSync } from 'node:fs'
import { basename, extname, relative, resolve } from 'node:path'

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

    let root = process.cwd()
    let input = {}
    let outDir = null

    const plugin = {
        name: 'filament-components',
        enforce: 'pre',

        // In `vite dev` as in the build, the mapped specifiers stay bare: the page's import map resolves them.
        resolveId(id) {
            return isExternal(id) ? { id, external: true } : null
        },

        // `vite dev` pre-transforms what a module imports; the browser never asks the server for these.
        load(id) {
            return isExternal(id) ? 'export {}' : null
        },

        config(config) {
            root = resolve(options.root ?? config.root ?? process.cwd())
            input = resolveInput(
                options.input ?? defaultInputs[framework],
                root,
            )
            outDir = resolve(
                root,
                options.outDir ?? `public/filament/components/${framework}`,
            )

            if (Object.keys(input).length === 0) {
                throw new Error(
                    `No Filament components match ${JSON.stringify(options.input ?? defaultInputs[framework])} in ${root}.`,
                )
            }

            return {
                publicDir: false,
                optimizeDeps: {
                    exclude: externals,
                    noDiscovery: true,
                    include: [],
                },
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
                    outDir,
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

        /**
         * `vite dev`: the page imports the components from the dev server instead of `outDir`. The plugin writes
         * `public/filament-components-{framework}.hot` (the server's URL, each entry's source and `outDir`), which
         * `ReactComponent` / `VueComponent` read to point a module registered in `outDir` at its source, and the root
         * view to load Vite's client; it is removed when the server stops. The bundle's React and Vue are production
         * builds, which have no Fast Refresh or Vue HMR runtime, so a change reloads the page.
         */
        configureServer(server) {
            const hotFile = resolve(
                root,
                `public/filament-components-${framework}.hot`,
            )
            const escaped = externals.map((specifier) =>
                specifier.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'),
            )
            const prefixed = new RegExp(
                `(["'])/@id/(${escaped.join('|')})\\1`,
                'g',
            )

            // Vite prefixes the external specifiers with `/@id/`; they must stay bare for the import map.
            server.middlewares.use((request, response, next) => {
                const end = response.end.bind(response)

                response.end = (chunk, ...args) => {
                    const type = String(
                        response.getHeader('Content-Type') ?? '',
                    )

                    if (chunk && type.includes('javascript')) {
                        const source = Buffer.isBuffer(chunk)
                            ? chunk.toString('utf8')
                            : String(chunk)
                        const rewritten = source.replace(prefixed, '$1$2$1')

                        if (rewritten !== source) {
                            if (!response.headersSent) {
                                response.setHeader(
                                    'Content-Length',
                                    Buffer.byteLength(rewritten),
                                )
                            }

                            return end(rewritten, ...args)
                        }
                    }

                    return end(chunk, ...args)
                }

                next()
            })

            server.httpServer?.once('listening', () => {
                const address = server.httpServer.address()
                const url =
                    server.resolvedUrls?.local?.[0]?.replace(/\/$/, '') ??
                    `http://localhost:${typeof address === 'object' ? address.port : 5173}`

                writeFileSync(
                    hotFile,
                    JSON.stringify({
                        url,
                        outDir,
                        entries: Object.fromEntries(
                            Object.entries(input).map(([name, file]) => [
                                name,
                                '/' +
                                    relative(root, file).split('\\').join('/'),
                            ]),
                        ),
                    }),
                )
            })

            const removeHotFile = () => rmSync(hotFile, { force: true })

            server.httpServer?.once('close', removeHotFile)
            process.once('SIGINT', () => {
                removeHotFile()
                process.exit()
            })
            process.once('SIGTERM', () => {
                removeHotFile()
                process.exit()
            })
        },

        // No HMR runtime to apply an update to (see above): every change to a component reloads the page.
        // Only files the components import count: the watcher also sees the application's own writes (sessions, logs).
        handleHotUpdate({ modules, server }) {
            if (modules.length === 0) {
                return
            }

            server.ws.send({ type: 'full-reload', path: '*' })

            return []
        },
    }

    // `@vitejs/plugin-vue` adds HMR code for `vite dev` that calls Vue's development HMR runtime, which the bundle's
    // production Vue does not have: a no-op stands in for it, as a change reloads the page anyway (see above).
    const vueHotReloadStub = {
        name: 'filament-components:vue-hmr-stub',
        enforce: 'post',
        apply: 'serve',
        transform(code, id) {
            if (
                framework !== 'vue' ||
                !/\.vue($|\?)/.test(id) ||
                !code.includes('__VUE_HMR_RUNTIME__')
            ) {
                return null
            }

            return {
                code: `const __VUE_HMR_RUNTIME__ = { createRecord: () => true, rerender() {}, reload() {} };\n${code}`,
                map: null,
            }
        },
    }

    return [plugin, vueHotReloadStub]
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
