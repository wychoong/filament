import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFormStore } from '../../packages/inertia/resources/js/core/form-store.ts'
import {
    createPageClient,
    identifyAction,
    remainingActionsAfterClosing,
    urlWithoutParameters,
} from '../../packages/inertia/resources/js/core/page-client.ts'
import {
    actionTitle,
    parsePlacement,
    performActionClick,
} from '../../packages/inertia/resources/js/core/actions.ts'
import {
    isFilled,
    parseStyleDeclarations,
} from '../../packages/inertia/resources/js/core/text.ts'

globalThis.window ??= { location: { href: 'http://localhost/admin/posts' } }

/** A stand-in for Inertia's router that records visits and lets a test answer them. */
function fakeRouter() {
    const visits = []

    return {
        visits,
        get: (url, data, options) => visits.push({ method: 'get', url, data, options }),
        post: (url, data, options) => visits.push({ method: 'post', url, data, options }),
        replace: (options) => visits.push({ method: 'replace', ...options }),
        visit: (url) => visits.push({ method: 'visit', url }),
        answer(index, props) {
            const { options } = visits[index]
            options.onStart?.()
            options.onSuccess?.({ props })
            options.onFinish?.()
        },
    }
}

test('`identifyAction()` names an action with its parents, root first', () => {
    assert.deepEqual(
        identifyAction({ name: 'edit', context: { recordKey: '1', table: true } }, [{ name: 'parent', data: { a: 1 } }]),
        {
            name: 'edit',
            context: { recordKey: '1', table: true },
            arguments: {},
            data: {},
            parents: [{ name: 'parent', context: {}, arguments: {}, data: { a: 1 } }],
        },
    )
})

test('closing a modal keeps the ones below it, or fewer when it cancels its parents', () => {
    const stack = [{ name: 'a' }, { name: 'b' }, { name: 'c' }]

    assert.equal(remainingActionsAfterClosing(stack, [], 2), 2)
    assert.equal(remainingActionsAfterClosing(stack, [{ nestingIndex: 2, cancelParentActionsOnClose: true }], 2), 0)
    assert.equal(remainingActionsAfterClosing(stack, [{ nestingIndex: 2, cancelParentActionsOnClose: 'b' }], 2), 1)
    assert.equal(remainingActionsAfterClosing(stack, [{ nestingIndex: 2, cancelParentActionsOnClose: 'missing' }], 2), 2)
})

test('`urlWithoutParameters()` removes the parameters that opened modals', () => {
    assert.equal(
        urlWithoutParameters('http://localhost/admin?action=edit&actionArguments[id]=1&search=x', ['action', 'actionArguments']),
        'http://localhost/admin?search=x',
    )
    assert.equal(urlWithoutParameters('http://localhost/admin?search=x', ['action']), null)
})

test('the page client opens an action with a partial reload, and runs it when it has no modal', () => {
    const router = fakeRouter()
    const client = createPageClient({ router, store: createFormStore({ data: { title: 'A' } }) })

    client.mountAction({ name: 'archive', context: { recordKey: '1', table: true } }, true)

    assert.equal(router.visits[0].method, 'get')
    assert.deepEqual(router.visits[0].options.only, ['actions', 'filament', 'errors'])
    assert.equal(router.visits[0].options.headers['X-Filament-Endpoint'], 'action')
    assert.equal(JSON.parse(router.visits[0].data._action).name, 'archive')

    router.answer(0, { actions: { mountedActions: [], modals: [], icons: {}, shouldRun: true } })

    assert.equal(router.visits[1].method, 'post')
    assert.equal(router.visits[1].data._action.name, 'archive')
    assert.deepEqual(router.visits[1].data._state, { data: { title: 'A' } })
})

test('the page client keeps the open actions and modals of a response, and closes them without a request', () => {
    const router = fakeRouter()
    const client = createPageClient({ router, store: createFormStore({}) })
    const states = []

    client.subscribe(() => states.push(client.getSnapshot()))

    client.applyActions({
        mountedActions: [{ name: 'a' }, { name: 'b' }],
        modals: [{ nestingIndex: 0 }, { nestingIndex: 1 }],
        icons: {},
    })

    assert.equal(client.getSnapshot().modals.length, 2)
    assert.equal(client.getMountedActions().length, 2)

    client.unmountAction()

    assert.deepEqual(client.getMountedActions(), [{ name: 'a' }])
    assert.deepEqual(client.getSnapshot().modals, [{ nestingIndex: 0 }])
    assert.equal(router.visits.length, 0)
    assert.ok(states.length >= 2)
})

test('edits made while a request is in flight are applied again on top of its response', () => {
    const router = fakeRouter()
    const client = createPageClient({ router, store: createFormStore({ data: { title: 'A', body: '' } }) })

    client.refreshSchema('data.title', 'A')
    router.visits[0].options.onStart()
    client.setState('data.body', 'typed meanwhile')
    client.applyPageState({ data: { title: 'From server', body: '' } })

    assert.equal(client.store.get('data.title'), 'From server')
    assert.equal(client.store.get('data.body'), 'typed meanwhile')
})

test('a write marks the page as submitting until it finishes', () => {
    const router = fakeRouter()
    const client = createPageClient({ router, store: createFormStore({}) })

    client.submit('save')
    router.visits[0].options.onStart()
    assert.equal(client.getSnapshot().isSubmitting, true)
    router.visits[0].options.onFinish()
    assert.equal(client.getSnapshot().isSubmitting, false)
    assert.equal(router.visits[0].data._method_name, 'save')
})

test('`performActionClick()` closes, runs, opens or submits as the action says', () => {
    const calls = []
    const page = {
        submit: (method) => calls.push(['submit', method]),
        mountAction: (mount, opensModal, level) => calls.push(['mount', mount.name, opensModal, level]),
        callMountedAction: (args) => calls.push(['call', args]),
        unmountAction: () => calls.push(['unmount']),
    }
    const router = fakeRouter()
    const base = { isDisabled: false, url: null, jsClickHandler: null, closesModal: false, callsMountedAction: false, mount: null, method: null }

    performActionClick({ ...base, closesModal: true }, { page, router, nestingIndex: null })
    performActionClick({ ...base, callsMountedAction: true, arguments: { another: true } }, { page, router, nestingIndex: null })
    performActionClick({ ...base, mount: { name: 'edit' }, opensModal: true }, { page, router, nestingIndex: 1 })
    performActionClick({ ...base, method: 'save' }, { page, router, nestingIndex: null })
    performActionClick({ ...base, isDisabled: true, method: 'save' }, { page, router, nestingIndex: null })

    assert.deepEqual(calls, [['unmount'], ['call', { another: true }], ['mount', 'edit', true, 1], ['submit', 'save']])
})

test('`parsePlacement()` turns Filament placements into a side and an alignment', () => {
    assert.deepEqual(parsePlacement('bottom-start'), { side: 'bottom', align: 'start' })
    assert.deepEqual(parsePlacement('right-top'), { side: 'right', align: 'start' })
    assert.deepEqual(parsePlacement('left'), { side: 'left', align: 'center' })
    assert.deepEqual(parsePlacement('nonsense-end'), { side: 'bottom', align: 'end' })
})

test('text helpers', () => {
    assert.equal(isFilled({ html: ' ' }), false)
    assert.equal(isFilled('a'), true)
    assert.equal(actionTitle({ view: 'icon-button', label: 'Edit', tooltip: null }), 'Edit')
    assert.deepEqual(parseStyleDeclarations('--cols: 2; grid-column: span 2'), { '--cols': '2', 'grid-column': 'span 2' })
    assert.deepEqual(parseStyleDeclarations('--cols: 2; grid-column: span 2', true), { '--cols': '2', gridColumn: 'span 2' })
})
