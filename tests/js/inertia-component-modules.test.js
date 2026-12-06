import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import Vue from 'unplugin-vue/esbuild'
import {
    componentModuleUrl,
    hasComponentModuleFailed,
    loadComponentModule,
    setComponentModules,
    setModuleImporter,
} from '../../packages/inertia/resources/js/core/component-modules.ts'

function registry() {
    const provided = new Map()

    return {
        provided,
        isProvided: (name) => provided.has(name),
        register: (name, component) => provided.set(name, component),
    }
}

test('loads a registered module once, and registers its default export under its name', async () => {
    const imports = []
    setComponentModules({ 'acme.rating': '/rating.js' })
    setModuleImporter(async (url) => {
        imports.push(url)

        return { default: 'Rating' }
    })

    const { provided, isProvided, register } = registry()

    assert.equal(componentModuleUrl('acme.rating'), '/rating.js')
    assert.equal(componentModuleUrl('acme.unknown'), null)

    const [first, second] = await Promise.all([
        loadComponentModule('acme.rating', isProvided, register),
        loadComponentModule('acme.rating', isProvided, register),
    ])

    assert.equal(first, true)
    assert.equal(second, true)
    assert.deepEqual(imports, ['/rating.js'])
    assert.equal(provided.get('acme.rating'), 'Rating')
    assert.equal(
        await loadComponentModule('acme.rating', isProvided, register),
        true,
    )
    assert.deepEqual(imports, ['/rating.js'])
})

test('a module that registers several names itself is imported once for all of them', async () => {
    const imports = []
    const { provided, isProvided, register } = registry()
    setComponentModules({ 'acme.stars': '/kit.js', 'acme.hearts': '/kit.js' })
    setModuleImporter(async (url) => {
        imports.push(url)
        register('acme.stars', 'Stars')
        register('acme.hearts', 'Hearts')

        return {}
    })

    assert.equal(
        await loadComponentModule('acme.stars', isProvided, register),
        true,
    )
    assert.equal(
        await loadComponentModule('acme.hearts', isProvided, register),
        true,
    )
    assert.deepEqual(imports, ['/kit.js'])
    assert.equal(provided.get('acme.hearts'), 'Hearts')
})

test('a failed import or a module that provides nothing marks its names as failed, with an error naming the URL', async () => {
    const errors = []
    const consoleError = console.error
    console.error = (...args) => errors.push(args.join(' '))

    try {
        const { isProvided, register } = registry()
        setComponentModules({
            'acme.broken': '/broken.js',
            'acme.empty': '/empty.js',
        })
        setModuleImporter(async (url) => {
            if (url === '/broken.js') {
                throw new TypeError(
                    'Failed to fetch dynamically imported module',
                )
            }

            return {}
        })

        assert.equal(
            await loadComponentModule('acme.broken', isProvided, register),
            false,
        )
        assert.equal(hasComponentModuleFailed('acme.broken'), true)
        assert.match(
            errors[0],
            /\[acme\.broken\] could not be loaded from \/broken\.js/,
        )

        assert.equal(
            await loadComponentModule('acme.empty', isProvided, register),
            false,
        )
        assert.equal(hasComponentModuleFailed('acme.empty'), true)
        assert.match(
            errors[1],
            /\[acme\.empty\] was not provided by its module \/empty\.js/,
        )

        assert.equal(
            await loadComponentModule(
                'acme.unregistered',
                isProvided,
                register,
            ),
            false,
        )
        assert.equal(hasComponentModuleFailed('acme.unregistered'), false)
    } finally {
        console.error = consoleError
        setModuleImporter(null)
        setComponentModules(null)
    }
})

test('reads the map from the root view, and no map without a document', () => {
    setComponentModules(null)

    assert.equal(componentModuleUrl('acme.rating'), null)

    globalThis.document = {
        getElementById: (id) =>
            id === 'filament-inertia-component-modules'
                ? {
                      textContent:
                          '{"acme.rating":"/js/app/components/react/acme.rating.js?v=1"}',
                  }
                : null,
    }

    try {
        setComponentModules(null)

        assert.equal(
            componentModuleUrl('acme.rating'),
            '/js/app/components/react/acme.rating.js?v=1',
        )
    } finally {
        delete globalThis.document
        setComponentModules(null)
    }
})

/** The names a `declare module` block of a shipped declaration file exports. */
function declaredExports(file) {
    const source = readFileSync(file, 'utf8')

    return [...source.matchAll(/^\s{4}export (?:function|const) (\w+)/gm)]
        .map((match) => match[1])
        .sort()
}

/** The value exports of a public entry, as esbuild builds it. */
async function builtExports(entry, plugins = []) {
    const result = await build({
        entryPoints: [entry],
        bundle: true,
        write: false,
        metafile: true,
        format: 'esm',
        jsx: 'automatic',
        packages: 'external',
        outdir: 'build/public-api',
        logLevel: 'error',
        plugins,
    })

    return Object.values(result.metafile.outputs)
        .find((output) => output.entryPoint)
        .exports.sort()
}

test('the shipped declarations list exactly the public API of each front end', async () => {
    assert.deepEqual(
        declaredExports('packages/inertia/resources/types/filament-react.d.ts'),
        await builtExports('packages/inertia/resources/js/react/public.tsx'),
    )
    assert.deepEqual(
        declaredExports('packages/inertia/resources/types/filament-vue.d.ts'),
        await builtExports('packages/inertia/resources/js/vue/public.ts', [
            Vue({ isProduction: true }),
        ]),
    )
})
