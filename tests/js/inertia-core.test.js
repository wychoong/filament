import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
    getPath,
    resolveRelativePath,
    setPath,
} from '../../packages/inertia/resources/js/core/paths.ts'
import { createFormStore } from '../../packages/inertia/resources/js/core/form-store.ts'
import {
    evaluate,
    getDependencies,
    looselyEquals,
} from '../../packages/inertia/resources/js/core/expressions.ts'
import { matchesKeyBinding } from '../../packages/inertia/resources/js/core/http.ts'

test('`getPath()` reads nested state by dot path', () => {
    const state = { data: { name: 'Dan', tags: ['a', 'b'] } }

    assert.equal(getPath(state, 'data.name'), 'Dan')
    assert.equal(getPath(state, 'data.tags.1'), 'b')
    assert.equal(getPath(state, 'data.missing.deep'), undefined)
    assert.deepEqual(getPath(state, null), state)
})

test('`setPath()` returns new objects along the path and keeps the rest', () => {
    const state = { data: { name: 'Dan' }, other: { value: 1 } }
    const nextState = setPath(state, 'data.name', 'Taylor')

    assert.equal(nextState.data.name, 'Taylor')
    assert.equal(state.data.name, 'Dan')
    assert.notEqual(nextState.data, state.data)
    assert.equal(nextState.other, state.other)
    assert.deepEqual(setPath({}, 'data.address.city', 'Paris'), {
        data: { address: { city: 'Paris' } },
    })
})

test('`setPath()` turns an empty PHP array into an object for a named key, and keeps lists', () => {
    const state = { mountedActions: [{ name: 'edit', data: [] }] }
    const nextState = setPath(state, 'mountedActions.0.data.title', 'Hello')

    assert.ok(Array.isArray(nextState.mountedActions))
    assert.deepEqual(nextState.mountedActions[0].data, { title: 'Hello' })
    assert.equal(
        JSON.stringify(nextState.mountedActions[0].data),
        '{"title":"Hello"}',
    )
    assert.deepEqual(setPath({ tags: ['a'] }, 'tags.1', 'b'), {
        tags: ['a', 'b'],
    })
})

test('`resolveRelativePath()` resolves paths against the container state path', () => {
    assert.equal(resolveRelativePath('name', 'data'), 'data.name')
    assert.equal(resolveRelativePath('../type', 'data.address'), 'data.type')
})

test('the form store notifies subscribers and changes its snapshot only on change', () => {
    const store = createFormStore({ data: { name: 'Dan' } })
    const snapshot = store.getState()
    let notifications = 0

    const unsubscribe = store.subscribe(() => notifications++)

    store.set('data.name', 'Taylor')

    assert.equal(store.get('data.name'), 'Taylor')
    assert.notEqual(store.getState(), snapshot)
    assert.equal(notifications, 1)

    store.replace({ data: { name: 'Jess' } })

    assert.equal(store.get('data.name'), 'Jess')
    assert.equal(notifications, 2)

    unsubscribe()
    store.set('data.name', 'Sam')

    assert.equal(notifications, 2)
})

test("`looselyEquals()` compares as PHP's loose comparison does for form values", () => {
    assert.equal(looselyEquals('1', 1), true)
    assert.equal(looselyEquals(null, ''), true)
    assert.equal(looselyEquals(true, '1'), true)
    assert.equal(looselyEquals('a', 'b'), false)
})

test('`evaluate()` evaluates conditions against the state', () => {
    const state = { data: { type: 'business', count: 3, name: '' } }

    assert.equal(evaluate(null, state), true)
    assert.equal(
        evaluate({ type: 'is', field: 'data.type', value: 'business' }, state),
        true,
    )
    assert.equal(
        evaluate({ type: 'in', field: 'data.type', values: ['person'] }, state),
        false,
    )
    assert.equal(evaluate({ type: 'blank', field: 'data.name' }, state), true)
    assert.equal(
        evaluate({ type: 'gt', field: 'data.count', value: 2 }, state),
        true,
    )
    assert.equal(
        evaluate(
            {
                type: 'and',
                conditions: [
                    { type: 'filled', field: 'data.type' },
                    {
                        type: 'not',
                        condition: {
                            type: 'lte',
                            field: 'data.count',
                            value: 1,
                        },
                    },
                ],
            },
            state,
        ),
        true,
    )
    assert.equal(
        evaluate(
            {
                type: 'js',
                expression: "$get('type') === 'business'",
                containerStatePath: 'data',
            },
            state,
        ),
        true,
    )
    assert.throws(
        () => evaluate({ type: 'unknown' }, state),
        /Unknown Filament expression type/,
    )
})

test('`getDependencies()` lists the paths a condition reads', () => {
    assert.deepEqual(
        getDependencies({
            type: 'or',
            conditions: [
                { type: 'is', field: 'data.a', value: 1 },
                { type: 'filled', field: 'data.b' },
            ],
        }),
        ['data.a', 'data.b'],
    )
    assert.equal(getDependencies({ type: 'js', expression: 'true' }), null)
})

test('`tableUrl()` replaces query string parameters, with nested values in brackets', async () => {
    const { tableUrl } =
        await import('../../packages/inertia/resources/js/core/table.ts')

    const url = tableUrl(
        'http://localhost/posts?search=a&filters[kind][value]=one&page=3&tab=all',
        {
            search: 'b',
            filters: { kind: { value: 'two' }, status: { value: null } },
            page: null,
        },
    )

    assert.equal(
        decodeURIComponent(url),
        'http://localhost/posts?tab=all&search=b&filters[kind][value]=two',
    )
    assert.equal(
        tableUrl('http://localhost/posts?filters[kind][value]=one', {
            filters: null,
        }),
        'http://localhost/posts',
    )
})

test('`pluralize()` chooses the form of a translation as `trans_choice()` does', async () => {
    const { pluralize } =
        await import('../../packages/inertia/resources/js/core/table.ts')

    const selected = '1 record selected|:count records selected'
    const overview = '{1} Showing 1 result|[2,*] Showing :total results'

    assert.equal(pluralize(selected, 1, { count: '1' }), '1 record selected')
    assert.equal(pluralize(selected, 3, { count: '3' }), '3 records selected')
    assert.equal(pluralize(overview, 1, { total: '1' }), 'Showing 1 result')
    assert.equal(pluralize(overview, 7, { total: '7' }), 'Showing 7 results')
})

test('`matchesKeyBinding()` reads key bindings as Mousetrap does, with `mod` per platform', () => {
    const key = (key, modifiers = {}) => ({
        key,
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        shiftKey: false,
        ...modifiers,
    })

    assert.equal(matchesKeyBinding(key('k', { metaKey: true }), 'mod+k', true), true)
    assert.equal(matchesKeyBinding(key('k', { ctrlKey: true }), 'mod+k', true), false)
    assert.equal(matchesKeyBinding(key('k', { ctrlKey: true }), 'mod+k', false), true)
    assert.equal(matchesKeyBinding(key('K', { ctrlKey: true, shiftKey: true }), 'ctrl+shift+k', false), true)
    assert.equal(matchesKeyBinding(key('k'), 'mod+k', false), false)
    assert.equal(matchesKeyBinding(key('/'), '/', false), true)
})
