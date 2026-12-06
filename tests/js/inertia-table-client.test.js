import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
    ariaSort,
    createSearchDebouncer,
    createTableNavigation,
    limitSelection,
    toggleKey,
    togglePageKeys,
} from '../../packages/inertia/resources/js/core/table-client.ts'
import { createCopyable } from '../../packages/inertia/resources/js/core/copyable.ts'
import { createLiveUpdater, parseDuration } from '../../packages/inertia/resources/js/core/live.ts'

globalThis.window ??= {}
globalThis.window.location = { href: 'http://localhost/admin/posts?page=2&search=a' }

test('the page table visits its URL with the new query string, resetting the page', () => {
    const visits = []
    const navigation = createTableNavigation({
        router: { get: (url, data, options) => visits.push({ url, options }) },
        getPageParameter: () => 'page',
        isEmbedded: false,
        getController: () => null,
        reloadPage: () => assert.fail('not embedded'),
    })

    navigation.visit({ sort: 'title:desc' })
    navigation.visit({ page: 3 }, false)

    assert.equal(visits[0].url, 'http://localhost/admin/posts?search=a&sort=title%3Adesc')
    assert.deepEqual(visits[0].options.only, ['table', 'filament', 'errors'])
    assert.equal(visits[1].url, 'http://localhost/admin/posts?search=a&page=3')
})

test('an embedded table reloads the page, and a table with a controller hands it the changes', () => {
    const reloads = []
    const embedded = createTableNavigation({
        router: {},
        getPageParameter: () => 'posts_page',
        isEmbedded: true,
        getController: () => null,
        reloadPage: (url) => reloads.push(url),
    })

    embedded.visit({ posts_search: 'x' })
    assert.equal(reloads[0], 'http://localhost/admin/posts?page=2&search=a&posts_search=x')

    const changes = []
    const controlled = createTableNavigation({
        router: {},
        getPageParameter: () => 'page',
        isEmbedded: false,
        getController: () => ({ visit: (c) => changes.push(c) }),
        reloadPage: () => {},
    })

    controlled.visit({ search: 'y' })
    assert.deepEqual(changes, [{ search: 'y', page: null }])
})

test('selection helpers', () => {
    assert.deepEqual(toggleKey(['1'], '2'), ['1', '2'])
    assert.deepEqual(toggleKey(['1', '2'], '1'), ['2'])
    assert.deepEqual(togglePageKeys(['9'], ['1', '2']), ['9', '1', '2'])
    assert.deepEqual(togglePageKeys(['1', '2', '9'], ['1', '2']), ['9'])
    assert.deepEqual(limitSelection(['1', '2'], ['1'], 1), ['2'])
    assert.deepEqual(limitSelection(['1', '2', '3', '4'], ['1'], 3), ['1', '2', '3'])
    assert.deepEqual(limitSelection(['1', '2'], [], null), ['1', '2'])
    assert.equal(ariaSort({ isSortable: true, sortDirection: 'desc' }), 'descending')
    assert.equal(ariaSort({ isSortable: false, sortDirection: null }), undefined)
})

test('the search field searches on Enter or blur only once per value', () => {
    const searches = []
    const debouncer = createSearchDebouncer({ getDebounce: () => 500, isOnBlur: () => true, onSearch: (v) => searches.push(v), initialValue: '' })

    debouncer.onInput('a')
    debouncer.onBlur('a')
    debouncer.onEnter('a')
    debouncer.onEnter('b')

    assert.deepEqual(searches, ['a', 'b'])
})

test('a live field sends its old value once its debounce passes, or on blur', async () => {
    const refreshes = []
    const field = { statePath: 'data.title', props: { isLive: true, isLiveOnBlur: true } }
    const updater = createLiveUpdater(() => field, (path, old) => refreshes.push([path, old]))

    updater.onChange('first')
    updater.onChange('second')
    updater.onBlur()

    assert.deepEqual(refreshes, [['data.title', 'first']])
    assert.equal(parseDuration('1s'), 1000)
    assert.equal(parseDuration(250), 250)
})

test('a copyable inside a link shows its message at once', async () => {
    const messages = []
    let written = null

    globalThis.window.navigator = { clipboard: { writeText: async (text) => { written = text } } }

    const copyable = createCopyable(
        () => ({ state: 'abc', message: 'Copied', duration: 10, label: 'Copy', failureMessage: 'Failed' }),
        () => false,
        (message) => messages.push(message),
    )

    await copyable.copy({ preventDefault() {}, stopPropagation() {}, target: null, currentTarget: null })
    assert.equal(written, 'abc')
    assert.deepEqual(messages, ['Copied'])
    copyable.dispose()
})
