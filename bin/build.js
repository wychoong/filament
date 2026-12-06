import * as esbuild from 'esbuild'
import * as fs from 'fs'
import { createRequire } from 'module'
import Vue from 'unplugin-vue/esbuild'
import { buildInter } from './fonts.js'

const isDev = process.argv.includes('--dev')

function cleanDirectory(directory) {
    if (fs.existsSync(directory)) {
        fs.rmSync(directory, { recursive: true })
    }

    fs.mkdirSync(directory, { recursive: true })
}

async function compile(options) {
    const context = await esbuild.context(options)

    if (isDev) {
        await context.watch()
    } else {
        await context.rebuild()
        await context.dispose()
    }
}

const defaultOptions = {
    define: {
        'process.env.NODE_ENV': isDev ? `'development'` : `'production'`,
    },
    bundle: true,
    mainFields: ['module', 'main'],
    platform: 'neutral',
    sourcemap: isDev ? 'inline' : false,
    sourcesContent: isDev,
    treeShaking: true,
    target: ['es2020'],
    minify: !isDev,
    loader: {
        '.jpg': 'dataurl',
        '.png': 'dataurl',
        '.svg': 'text',
        '.gif': 'dataurl',
        '.woff': 'file',
        '.woff2': 'file',
        '.data': 'base64',
    },
    plugins: [
        {
            name: 'watchPlugin',
            setup: function (build) {
                build.onStart(() => {
                    console.log(
                        `Build started at ${new Date(
                            Date.now(),
                        ).toLocaleTimeString()}: ${
                            build.initialOptions.outfile ??
                            build.initialOptions.outdir
                        }`,
                    )
                })

                build.onEnd((result) => {
                    if (result.errors.length > 0) {
                        console.log(
                            `Build failed at ${new Date(
                                Date.now(),
                            ).toLocaleTimeString()}: ${
                                build.initialOptions.outfile ??
                                build.initialOptions.outdir
                            }`,
                            result.errors,
                        )
                    } else {
                        console.log(
                            `Build finished at ${new Date(
                                Date.now(),
                            ).toLocaleTimeString()}: ${
                                build.initialOptions.outfile ??
                                build.initialOptions.outdir
                            }`,
                        )
                    }
                })
            },
        },
    ],
}

const corePackages = [
    'actions',
    'forms',
    'notifications',
    'panels',
    'schemas',
    'support',
    'tables',
]

corePackages.forEach((packageName) => {
    compile({
        ...defaultOptions,
        platform: 'browser',
        entryPoints: [`./packages/${packageName}/resources/js/index.js`],
        outfile: `./packages/${packageName}/dist/index.js`,
    })
})

compile({
    ...defaultOptions,
    platform: 'browser',
    entryPoints: [`./packages/panels/resources/js/echo.js`],
    outfile: `./packages/panels/dist/echo.js`,
})

cleanDirectory('./packages/panels/dist/fonts/inter')

buildInter('./packages/panels/dist/fonts/inter')

const formComponents = [
    'builder',
    'checkbox-list',
    'code-editor',
    'color-picker',
    'date-time-picker',
    'file-upload',
    'js-field',
    'key-value',
    'markdown-editor',
    'repeater',
    'rich-editor',
    'select',
    'slider',
    'tags-input',
    'textarea',
    'text-input/password-reveal',
    'toggle-buttons',
]

formComponents.forEach((component) => {
    compile({
        ...defaultOptions,
        entryPoints: [
            `./packages/forms/resources/js/components/${component}.js`,
        ],
        outfile: `./packages/forms/dist/components/${component}.js`,
    })
})

const schemaComponents = ['actions', 'js-component', 'tabs', 'wizard']

schemaComponents.forEach((component) => {
    compile({
        ...defaultOptions,
        entryPoints: [
            `./packages/schemas/resources/js/components/${component}.js`,
        ],
        outfile: `./packages/schemas/dist/components/${component}.js`,
    })
})

const tableColumns = ['checkbox', 'select', 'text-input', 'toggle']

tableColumns.forEach((column) => {
    compile({
        ...defaultOptions,
        entryPoints: [
            `./packages/tables/resources/js/components/columns/${column}.js`,
        ],
        outfile: `./packages/tables/dist/components/columns/${column}.js`,
    })
})

const widgets = ['chart', 'js-widget', 'stats-overview/stat/chart']

widgets.forEach((widget) => {
    compile({
        ...defaultOptions,
        entryPoints: [
            `./packages/widgets/resources/js/components/${widget}.js`,
        ],
        outfile: `./packages/widgets/dist/components/${widget}.js`,
    })
})

// The React bundle is an ES module split into chunks: `app.js` is the entry, and code that only some pages need
// (FilePond, the editors' libraries, Chart.js, noUiSlider…) is imported with `import()` into `chunks/`, which
// `InertiaServiceProvider` registers so `php artisan filament:assets` publishes them beside the entry.
if (!isDev) {
    cleanDirectory('./packages/inertia/dist/react/chunks')
    cleanDirectory('./packages/inertia/dist/react/shared')
}

// The shared runtime entries (round 10): stable, unhashed modules beside `app.js` that the root view's import map points
// the bare specifiers of an application's own components at (`react`, `@filament/react`…), so a component built by the
// application, with those specifiers external, runs on the bundle's own React, Inertia and Filament contexts. They are
// entries of the same split build as `app.js`, so their code sits in the chunks `app.js` already loads, once.
const require = createRequire(import.meta.url)

// React's packages are CommonJS, whose export names esbuild cannot list for `export *`: each shared entry re-exports
// the names of the production build by name.
const reactSharedModules = {
    react: 'react/cjs/react.production.js',
    'react/jsx-runtime': 'react/cjs/react-jsx-runtime.production.js',
    'react-dom': 'react-dom/cjs/react-dom.production.js',
    'react-dom/client': 'react-dom/cjs/react-dom-client.production.js',
}

function sharedModulesPlugin(sources) {
    return {
        name: 'filament-shared-modules',
        setup(build) {
            build.onResolve({ filter: /^filament-shared:/ }, (args) => ({
                path: args.path.slice('filament-shared:'.length),
                namespace: 'filament-shared',
            }))

            build.onLoad(
                { filter: /.*/, namespace: 'filament-shared' },
                (args) => ({
                    contents: sources[args.path],
                    resolveDir: process.cwd(),
                    loader: 'js',
                }),
            )
        },
    }
}

function reExportCommonJs(specifier, productionFile) {
    const names = Object.keys(
        require(`../node_modules/${productionFile}`),
    ).filter((name) => /^[A-Za-z_$][\w$]*$/.test(name) && name !== 'default')

    return `import * as module from ${JSON.stringify(specifier)}\nexport const { ${names.join(', ')} } = module\nexport default module.default ?? module\n`
}

const reactSharedSources = {
    ...Object.fromEntries(
        Object.entries(reactSharedModules).map(([specifier, file]) => [
            specifier,
            reExportCommonJs(specifier, file),
        ]),
    ),
    // Vite's development transform imports `jsxDEV` from `react/jsx-dev-runtime`, which React's production build leaves
    // undefined: it is mapped to the production `jsx()`, so a component served by `vite dev` renders on this React.
    'react/jsx-dev-runtime':
        "import { jsx } from 'react/jsx-runtime'\nexport { Fragment } from 'react/jsx-runtime'\nexport function jsxDEV(type, props, key) { return jsx(type, props, key) }\n",
    '@inertiajs/react': "export * from '@inertiajs/react'\n",
}

/** The import map's specifiers, each with the shared entry it points at (relative to the bundle's directory). */
const reactSharedEntries = {
    react: 'shared/react',
    'react/jsx-runtime': 'shared/react-jsx-runtime',
    'react/jsx-dev-runtime': 'shared/react-jsx-dev-runtime',
    'react-dom': 'shared/react-dom',
    'react-dom/client': 'shared/react-dom-client',
    '@inertiajs/react': 'shared/inertia-react',
    '@filament/react': 'shared/filament-react',
}

compile({
    ...defaultOptions,
    platform: 'browser',
    format: 'esm',
    jsx: 'automatic',
    target: ['es2022'],
    splitting: true,
    entryPoints: {
        app: './packages/inertia/resources/js/react/app.tsx',
        ...Object.fromEntries(
            Object.entries(reactSharedEntries).map(([specifier, entry]) => [
                entry,
                specifier === '@filament/react'
                    ? './packages/inertia/resources/js/react/public.tsx'
                    : `filament-shared:${specifier}`,
            ]),
        ),
    },
    plugins: [
        ...defaultOptions.plugins,
        sharedModulesPlugin(reactSharedSources),
    ],
    entryNames: '[dir]/[name]',
    chunkNames: 'chunks/[name]-[hash]',
    banner: {
        js: '/*! Includes @ui-sdk/core and @ui-sdk/react (https://github.com/vercel-labs/ui), licensed under the Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0 */',
    },
    outdir: './packages/inertia/dist/react',
})

// The view names each front end's bundle registers, for the server's check in tests (see `ComponentRegistry`).
async function writeComponentsManifest(framework, entry, options = {}) {
    if (isDev) {
        return
    }

    // Split like the bundle, so the chunks the components load on demand (FilePond, dayjs locales…) are not run here.
    const builtInsOutdir = `./packages/inertia/dist/${framework}/.built-ins`

    await esbuild.build({
        entryPoints: { 'built-ins': entry },
        bundle: true,
        splitting: true,
        format: 'esm',
        platform: 'node',
        jsx: 'automatic',
        packages: 'external',
        outdir: builtInsOutdir,
        outExtension: { '.js': '.mjs' },
        logLevel: 'error',
        ...options,
    })

    try {
        const { builtInComponents, builtInPages } = await import(
            new URL(`../${builtInsOutdir}/built-ins.mjs`, import.meta.url)
        )

        fs.writeFileSync(
            `./packages/inertia/dist/${framework}/components.json`,
            JSON.stringify(
                {
                    components: Object.keys(builtInComponents).sort(),
                    pages: Object.keys(builtInPages).sort(),
                },
                null,
                4,
            ) + '\n',
        )
    } finally {
        fs.rmSync(builtInsOutdir, { recursive: true })
    }
}

await writeComponentsManifest(
    'react',
    './packages/inertia/resources/js/react/built-ins.tsx',
)

// The Vue bundle: the same layout as React's (`app.js` and `chunks/`), its components written as single-file
// components and compiled by `unplugin-vue`. It shares `core/` with the React bundle, and ships its own copies of
// Vue, Inertia's Vue adapter and UI SDK's Vue package.
const vueOptions = {
    define: {
        __VUE_OPTIONS_API__: 'true',
        __VUE_PROD_DEVTOOLS__: 'false',
        __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
    },
    plugins: [Vue({ isProduction: !isDev })],
}

if (!isDev) {
    cleanDirectory('./packages/inertia/dist/vue/chunks')
    cleanDirectory('./packages/inertia/dist/vue/shared')
}

const vueSharedEntries = {
    vue: 'shared/vue',
    '@inertiajs/vue3': 'shared/inertia-vue',
    '@filament/vue': 'shared/filament-vue',
}

compile({
    ...defaultOptions,
    platform: 'browser',
    format: 'esm',
    target: ['es2022'],
    splitting: true,
    entryPoints: {
        app: './packages/inertia/resources/js/vue/app.ts',
        ...Object.fromEntries(
            Object.entries(vueSharedEntries).map(([specifier, entry]) => [
                entry,
                specifier === '@filament/vue'
                    ? './packages/inertia/resources/js/vue/public.ts'
                    : `filament-shared:${specifier}`,
            ]),
        ),
    },
    entryNames: '[dir]/[name]',
    chunkNames: 'chunks/[name]-[hash]',
    banner: {
        js: '/*! Includes @ui-sdk/core and @ui-sdk/vue (https://github.com/vercel-labs/ui), licensed under the Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0 */',
    },
    outdir: './packages/inertia/dist/vue',
    define: { ...defaultOptions.define, ...vueOptions.define },
    plugins: [
        ...defaultOptions.plugins,
        ...vueOptions.plugins,
        sharedModulesPlugin({
            vue: "export * from 'vue'\n",
            '@inertiajs/vue3': "export * from '@inertiajs/vue3'\n",
        }),
    ],
})

await writeComponentsManifest(
    'vue',
    './packages/inertia/resources/js/vue/built-ins.ts',
    vueOptions,
)
