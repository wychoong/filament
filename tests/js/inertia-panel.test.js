import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
    createGlobalSearch,
    globalSearchArrowTarget,
    visitsResultInPage,
} from '../../packages/inertia/resources/js/core/global-search.ts'
import {
    createDatabaseNotifications,
    hasDatabaseNotifications,
} from '../../packages/inertia/resources/js/core/database-notifications.ts'

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

const search = { debounce: 10, loadingMessage: 'Loading', failureMessage: 'Failed' }

test('global search waits for the debounce, sends only the last term and reports its status', async () => {
    const terms = []
    const results = []
    const statuses = []

    const client = createGlobalSearch({
        search,
        request: async (term) => {
            terms.push(term)

            return { query: term, message: `${term} found`, categories: [] }
        },
        onResults: (value) => results.push(value),
        onStatus: (value) => statuses.push(value),
    })

    client.setQuery('ne')
    client.setQuery(' needle ')
    await wait(30)

    assert.deepEqual(terms, ['needle'])
    assert.deepEqual(results.map((value) => value?.query), ['needle'])
    assert.deepEqual(statuses, ['Loading', 'needle found'])

    client.setQuery('   ')
    assert.equal(results.at(-1), null)
    client.destroy()
})

test('global search ignores a cancelled request and reports a failed one', async () => {
    const results = []
    const statuses = []
    let release

    const client = createGlobalSearch({
        search,
        request: (term, signal) =>
            term === 'slow'
                ? new Promise((resolve) => {
                      release = () => resolve({ query: term, message: '', categories: [] })
                  })
                : Promise.reject(new Error('Server error')),
        onResults: (value) => results.push(value),
        onStatus: (value) => statuses.push(value),
    })

    client.setQuery('slow')
    await wait(20)
    client.setQuery('broken')
    release()
    await wait(30)

    assert.deepEqual(results, [])
    assert.deepEqual(statuses, ['Loading', 'Loading', 'Failed'])
    client.destroy()
})

test('arrow keys move from the field through the results and back', () => {
    const links = ['first', 'second']

    assert.equal(globalSearchArrowTarget('ArrowDown', links, 'input-element'), 'first')
    assert.equal(globalSearchArrowTarget('ArrowDown', links, 'first'), 'second')
    assert.equal(globalSearchArrowTarget('ArrowDown', links, 'second'), 'second')
    assert.equal(globalSearchArrowTarget('ArrowUp', links, 'second'), 'first')
    assert.equal(globalSearchArrowTarget('ArrowUp', links, 'first'), 'input')
    assert.equal(globalSearchArrowTarget('ArrowDown', [], null), null)
    assert.equal(globalSearchArrowTarget('Enter', links, 'first'), null)
})

test('a result opens in the page unless a modifier key is held or it is on another origin', () => {
    const plain = { metaKey: false, ctrlKey: false, shiftKey: false }
    const here = 'https://example.com/admin/posts'

    assert.equal(visitsResultInPage(plain, '/admin/posts/1', here), true)
    assert.equal(visitsResultInPage({ ...plain, metaKey: true }, '/admin/posts/1', here), false)
    assert.equal(visitsResultInPage({ ...plain, ctrlKey: true }, '/admin/posts/1', here), false)
    assert.equal(visitsResultInPage({ ...plain, shiftKey: true }, '/admin/posts/1', here), false)
    assert.equal(visitsResultInPage(plain, 'https://other.test/posts/1', here), false)
})

test('database notifications load the list, run operations and poll the summary or the list', async () => {
    const requests = []
    const lists = []
    const summaries = []
    let isOpen = false

    const client = createDatabaseNotifications({
        pollingInterval: 15,
        isOpen: () => isOpen,
        request: async (options) => {
            requests.push(options)

            return options.query?._summary
                ? { unreadCount: 3, triggerLabel: '3 unread' }
                : { unreadCount: 0, triggerLabel: 'None', notifications: [], icons: {} }
        },
        onList: (list) => lists.push(list),
        onSummary: (summary) => summaries.push(summary),
    })

    await client.load({ operation: 'markAllAsRead' })
    assert.deepEqual(requests[0], { method: 'POST', body: { operation: 'markAllAsRead' } })
    assert.equal(lists.length, 1)
    assert.deepEqual(summaries[0], { unreadCount: 0, triggerLabel: 'None' })

    await wait(25)
    assert.deepEqual(requests.at(-1), { query: { _summary: '1' } })
    assert.deepEqual(summaries.at(-1), { unreadCount: 3, triggerLabel: '3 unread' })

    isOpen = true
    const listsBefore = lists.length
    await wait(25)
    assert.deepEqual(requests.at(-1), {})
    assert.ok(lists.length > listsBefore)

    client.destroy()
    const requestCount = requests.length
    await wait(25)
    assert.equal(requests.length, requestCount)
})

test('the slide-over shows notifications while loading, and its empty state for an empty list', () => {
    assert.equal(hasDatabaseNotifications(null), true)
    assert.equal(hasDatabaseNotifications({ notifications: [] }), false)
    assert.equal(hasDatabaseNotifications({ notifications: [{ id: '1' }] }), true)
})
