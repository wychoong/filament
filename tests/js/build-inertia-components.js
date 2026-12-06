/**
 * Builds the custom component fixtures of the Inertia tests (`tests/js/inertia-components`) as an application would:
 * with Vite and Filament's preset (`packages/inertia/resources/js/vite/filament-components.js`), only these files
 * compiled, the import map's specifiers external. Also builds the React rating with plain esbuild, to show the
 * contract is not Vite's, and type-checks the React fixtures against the shipped `@filament/react` declarations.
 * The Inertia browser tests read `build/inertia-components/{react,vue}`, and run this when it is missing.
 */
import vue from '@vitejs/plugin-vue'
import { build as esbuild } from 'esbuild'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { build } from 'vite'
import filamentComponents, {
    sharedModules,
} from '../../packages/inertia/resources/js/vite/filament-components.js'

const outDir = 'build/inertia-components'

const silent = { configFile: false, logLevel: 'warn' }

await build({
    ...silent,
    plugins: [
        filamentComponents({
            framework: 'react',
            input: 'tests/js/inertia-components/react/*.tsx',
            outDir: `${outDir}/react`,
        }),
    ],
})

await build({
    ...silent,
    plugins: [
        vue(),
        filamentComponents({
            framework: 'vue',
            input: 'tests/js/inertia-components/vue/*.vue',
            outDir: `${outDir}/vue`,
        }),
    ],
})

await esbuild({
    entryPoints: ['tests/js/inertia-components/react/star-rating.tsx'],
    outdir: `${outDir}/esbuild`,
    bundle: true,
    format: 'esm',
    jsx: 'automatic',
    minify: true,
    external: sharedModules.react,
    logLevel: 'warning',
})

// Each module imports only the specifiers the import map provides: no copy of React, Vue or Filament.
for (const [framework, files] of Object.entries({
    react: [
        'star-rating',
        'star-rating-column',
        'star-rating-entry',
        'star-rating-widget',
        'custom-page',
    ],
    vue: [
        'star-rating',
        'star-rating-column',
        'star-rating-entry',
        'star-rating-widget',
        'custom-page',
    ],
    esbuild: ['star-rating'],
})) {
    for (const file of files) {
        const source = readFileSync(`${outDir}/${framework}/${file}.js`, 'utf8')
        const imports = [
            ...source.matchAll(/(?:import|from)\s*["']([^"']+)["']/g),
        ].map((match) => match[1])
        const allowed = sharedModules[framework === 'vue' ? 'vue' : 'react']

        for (const specifier of imports) {
            assert.ok(
                allowed.includes(specifier) || specifier.startsWith('./'),
                `${framework}/${file}.js imports ${specifier}, which the import map does not provide`,
            )
        }

        assert.match(
            source,
            /export\s*\{[^}]*\bdefault\b|export default/,
            `${framework}/${file}.js has a default export`,
        )
        assert.ok(
            source.length < 20_000,
            `${framework}/${file}.js bundles nothing but itself (${source.length} bytes)`,
        )
    }
}

// The scaffold's stubs (`make:filament-inertia-component`) compile too: the React ones type-check against the
// declarations below, the Vue ones build with the preset.
const stubsDirectory = 'packages/inertia/stubs/components'
const renderedStubs = `${outDir}/stubs`
mkdirSync(`${renderedStubs}/react`, { recursive: true })
mkdirSync(`${renderedStubs}/vue`, { recursive: true })

for (const stub of readdirSync(stubsDirectory).filter((file) =>
    /\.(tsx|vue)\.stub$/.test(file),
)) {
    const [name, extension] = stub.split('.')
    const className = name[0].toUpperCase() + name.slice(1) + 'Example'

    writeFileSync(
        `${renderedStubs}/${extension === 'vue' ? 'vue' : 'react'}/${name}.${extension}`,
        readFileSync(`${stubsDirectory}/${stub}`, 'utf8').replaceAll(
            '{{ class }}',
            className,
        ),
    )
}

await build({
    ...silent,
    plugins: [
        vue(),
        filamentComponents({
            framework: 'vue',
            input: `${renderedStubs}/vue/*.vue`,
            outDir: `${renderedStubs}/vue-build`,
        }),
    ],
})

execFileSync(
    process.execPath,
    [
        'node_modules/typescript/bin/tsc',
        '--strict',
        '--noEmit',
        '--skipLibCheck',
        '--jsx',
        'react-jsx',
        '--target',
        'es2022',
        '--moduleResolution',
        'bundler',
        '--module',
        'esnext',
        'packages/inertia/resources/types/filament-react.d.ts',
        ...[
            'star-rating',
            'star-rating-column',
            'star-rating-entry',
            'star-rating-widget',
            'custom-page',
        ].map((file) => `tests/js/inertia-components/react/${file}.tsx`),
    ],
    { stdio: 'inherit' },
)

console.log(`Built the custom component fixtures into ${outDir}.`)
