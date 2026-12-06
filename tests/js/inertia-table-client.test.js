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

test('a group checkbox is checked, indeterminate or not, and toggles every key of its group', async () => {
    const { groupCheckboxState } = await import('../../packages/inertia/resources/js/core/table-structure.ts')
    const checkbox = { label: 'Select group', recordKeys: ['1', '2'], isDisabled: false }

    const some = groupCheckboxState(checkbox, ['2', '9'])
    assert.equal(some.isChecked, false)
    assert.equal(some.isIndeterminate, true)
    assert.deepEqual(some.toggle(), ['2', '9', '1'])

    const all = groupCheckboxState(checkbox, ['1', '2', '9'])
    assert.equal(all.isChecked, true)
    assert.deepEqual(all.toggle(), ['9'])

    assert.equal(groupCheckboxState({ ...checkbox, recordKeys: [] }, []).isDisabled, true)
})

test('groups start collapsed by default, toggle by title, and the grouping value names the direction', async () => {
    const { collapsedGroups, groupingValue } = await import('../../packages/inertia/resources/js/core/table-structure.ts')

    const initial = collapsedGroups.initial({ areCollapsedByDefault: true }, ['one', null, 'two'])
    assert.deepEqual([...initial], ['one', 'two'])
    assert.equal(collapsedGroups.initial({ areCollapsedByDefault: false }, ['one']).size, 0)

    const toggled = collapsedGroups.toggle(initial, 'one')
    assert.equal(collapsedGroups.isCollapsed(toggled, 'one'), false)
    assert.equal(collapsedGroups.isCollapsed(initial, 'one'), true)
    assert.equal(collapsedGroups.toggle(initial, null), initial)
    assert.equal(collapsedGroups.isCollapsed(initial, null), false)

    assert.equal(groupingValue('status', 'desc'), 'status:desc')
    assert.equal(groupingValue('', 'asc'), 'none')
})

test('the column manager toggles a column, a group with its toggleable columns, and shows a group indeterminate', async () => {
    const { columnManagerCheckbox, visibleColumnStateItems } = await import('../../packages/inertia/resources/js/core/table-structure.ts')
    const column = (name, isToggled, isToggleable = true, isHidden = false) => ({ type: 'column', name, label: name, isHidden, isToggled, isToggleable, isToggledHiddenByDefault: null })
    const state = [
        column('title', true),
        { ...column('details', true), type: 'group', columns: [column('rating', true), column('tags', false), column('id', true, false), column('secret', false, true, true)] },
    ]

    const group = columnManagerCheckbox(state, state[1], null)
    assert.equal(group.isChecked, false)
    assert.equal(group.isIndeterminate, true)
    assert.equal(group.isDisabled, false)
    assert.deepEqual(group.toggle()[1].columns.map((item) => item.isToggled), [true, true, true, true])

    const tags = columnManagerCheckbox(state, state[1].columns[1], 'details')
    assert.equal(tags.toggle()[1].columns[1].isToggled, true)
    assert.equal(columnManagerCheckbox(state, state[1].columns[2], 'details').isDisabled, true)
    assert.equal(columnManagerCheckbox(state, state[0], null).toggle()[0].isToggled, false)

    assert.deepEqual(visibleColumnStateItems(state[1].columns).map((item) => item.name), ['rating', 'tags', 'id'])
})

test('reordering shows the new order at once, posts it to the reorder route, announces the move and reloads', async () => {
    const { createRecordReordering, orderRecords, reorderPositionLabel, reorderSortableList } = await import('../../packages/inertia/resources/js/core/table-reordering.ts')
    const reordering = { isReordering: true, animationDuration: 300, labels: { position: ':label, position :position of :count', moved: ':label moved to position :position of :count' } }
    const records = [{ key: '1', reorderLabel: 'First' }, { key: '2', reorderLabel: 'Second' }, { key: '3' }]
    const requests = []
    let reloads = 0

    globalThis.document ??= { cookie: '' }
    globalThis.fetch = async (url, options) => {
        requests.push({ url, body: JSON.parse(options.body), endpoint: options.headers['X-Filament-Endpoint'] })

        return { ok: true, json: async () => ({}) }
    }

    const controller = createRecordReordering(() => ({
        reordering,
        records,
        host: { relationManager: 'posts' },
        reorderUrl: 'http://localhost/admin/posts/reorder',
        reload: (onFinish) => {
            reloads++
            onFinish()
        },
    }))
    const states = []
    controller.subscribe(() => states.push(controller.getState()))

    await controller.save(['3', '1', '2'], '3')

    assert.deepEqual(states[0].pendingOrder, ['3', '1', '2'])
    assert.equal(states[0].isSaving, true)
    assert.deepEqual(requests, [{ url: 'http://localhost/admin/posts/reorder', body: { _order: ['3', '1', '2'], _dragged: '3' }, endpoint: 'reorder' }])
    assert.equal(controller.getState().announcement, '3 moved to position 1 of 3')
    assert.equal(controller.getState().isSaving, false)
    assert.equal(reloads, 1)
    assert.deepEqual(orderRecords(records, controller.getState().pendingOrder).map((record) => record.key), ['3', '1', '2'])

    controller.reset()
    assert.equal(controller.getState().pendingOrder, null)

    const list = reorderSortableList(reordering, records, false)
    assert.deepEqual(list.ids, ['1', '2', '3'])
    assert.equal(list.isEnabled, true)
    assert.equal(list.getLabel('1'), 'First')
    assert.equal(reorderSortableList(reordering, records, true).isEnabled, false)
    assert.equal(reorderPositionLabel(reordering, records[1], 2, 3), 'Second, position 2 of 3')
})

test('an editable cell saves a changed value, keeps an invalid one with its error, and skips an unchanged one', async () => {
    const { createEditableCell, editableCellAccessibility, normalizeEditableValue } = await import('../../packages/inertia/resources/js/core/editable-cell.ts')
    const props = { name: 'title', recordKey: '1', state: 'Hello', isDisabled: false, ariaLabel: 'Title', tooltip: null, messages: { saving: 'Saving', saved: 'Saved', failure: 'Failed' }, attributes: {} }
    const answers = [{ error: 'Too long' }, { error: null }]
    const bodies = []
    let reloads = 0

    globalThis.document ??= { cookie: '' }
    globalThis.fetch = async (url, options) => {
        bodies.push(JSON.parse(options.body))

        return { ok: true, json: async () => answers.shift() }
    }

    const cell = createEditableCell(() => props, () => ({ host: { relationManager: 'posts' }, reload: (onFinish) => { reloads++; onFinish() } }))

    await cell.save('Hello')
    assert.equal(bodies.length, 0)

    await cell.save('x'.repeat(30))
    assert.equal(cell.getState().error, 'Too long')
    assert.equal(cell.getState().state, 'x'.repeat(30))
    assert.equal(editableCellAccessibility(props, cell.getState(), 'e1')['aria-describedby'], 'e1')

    await cell.save('Renamed')
    assert.deepEqual(bodies[1], { _column: 'title', _record: '1', _value: 'Renamed', _table: { relationManager: 'posts' } })
    assert.equal(cell.getState().error, undefined)
    assert.equal(cell.getState().status, 'Saved')
    assert.equal(reloads, 1)

    props.state = 'Renamed'
    cell.serverStateChanged()
    assert.equal(cell.getState().state, 'Renamed')
    assert.equal(normalizeEditableValue(true), '1')
    assert.equal(normalizeEditableValue(null), '')
})

test('a table select keeps its table state in the browser, asks for the table with it and selects through the field', async () => {
    const { createTableSelect, modalTableSelectLabels, tableSelectKeys } = await import('../../packages/inertia/resources/js/core/table-select.ts')
    const calls = []
    const tables = []
    const tableSelect = createTableSelect({
        callMethod: async (method, args) => {
            calls.push({ method, args })

            return { result: { page: calls.length } }
        },
        onTable: (table) => tables.push(table),
    })
    let state = null
    const controller = () => tableSelect.controller({ state, setState: (next) => (state = next), isMultiple: false, maxItems: null, isDisabled: false })

    assert.equal(tableSelect.hasOwnState(), false)
    controller().visit({ search: 'rel', page: null })
    await new Promise((resolve) => setTimeout(resolve))
    assert.deepEqual(calls[0], { method: 'getTableForJs', args: { tableState: { search: 'rel' } } })
    assert.deepEqual(tables, [{ page: 1 }])
    assert.equal(tableSelect.hasOwnState(), true)

    assert.equal(controller().maxSelectable, 1)
    controller().setSelected(['3'])
    assert.equal(state, '3')
    assert.deepEqual(controller().selected, ['3'])

    assert.deepEqual(tableSelectKeys([1, null, '', 2]), ['1', '2'])
    assert.deepEqual(modalTableSelectLabels({ isMultiple: false, optionLabel: '' }), [])
    assert.deepEqual(modalTableSelectLabels({ isMultiple: true, optionLabels: ['A', 'B'] }), ['A', 'B'])
})
