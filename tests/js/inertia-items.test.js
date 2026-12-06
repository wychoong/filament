import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
    blockPickerAlign,
    blockPickerGroups,
    itemActionMount,
    itemReorderLabels,
    itemsPrefix,
    orderItems,
    syncCollapsedItems,
} from '../../packages/inertia/resources/js/core/items.ts'

const item = (key, extra = {}) => ({ key, isCollapsed: false, collapseKey: null, label: key, ...extra })

test('each layout has its class prefix', () => {
    assert.equal(itemsPrefix('index'), 'fi-fo-repeater')
    assert.equal(itemsPrefix('simple'), 'fi-fo-simple-repeater')
    assert.equal(itemsPrefix('table'), 'fi-fo-table-repeater')
    assert.equal(itemsPrefix('builder'), 'fi-fo-builder')
})

test('a dropped order is shown until the server answers, and labels name items in announcements', () => {
    const items = [item('a'), item('b', { reorderLabel: 'Bee' }), item('c')]

    assert.deepEqual(orderItems(items, ['c', 'a', 'b']).map((entry) => entry.key), ['c', 'a', 'b'])
    assert.equal(orderItems(items, null), items)

    const labels = itemReorderLabels(items, 'Item')
    assert.equal(labels.get('a'), 'Item')
    assert.equal(labels.get('b'), 'Bee')
})

test('collapsed state is kept for known items, read for new ones and forgotten for removed ones', () => {
    const next = syncCollapsedItems([item('a'), item('n', { isCollapsed: true })], { a: true, gone: false })

    assert.deepEqual(next, { a: true, n: true })
})

test('an item action runs with extra arguments, and not when it is disabled or cannot be mounted', () => {
    const action = { mount: { name: 'reorder', arguments: { item: 'x' }, context: {} }, isDisabled: false }

    assert.deepEqual(itemActionMount(action, { items: ['b', 'a'] }).arguments, { item: 'x', items: ['b', 'a'] })
    assert.equal(itemActionMount({ ...action, isDisabled: true }), null)
    assert.equal(itemActionMount({ mount: null }), null)
})

test('the block picker searches labels and groups blocks', () => {
    const blocks = [
        { name: 'heading', label: 'Heading', icon: null, group: 'Text' },
        { name: 'paragraph', label: 'Paragraph', icon: null, group: 'Text' },
        { name: 'image', label: 'Image', icon: null, group: null },
    ]

    const all = blockPickerGroups(blocks, '')
    assert.equal(all.hasGroups, true)
    assert.deepEqual(all.groups.map(([group, entries]) => [group, entries.length]), [['Text', 2], ['', 1]])
    assert.deepEqual(blockPickerGroups(blocks, ' para ').visibleBlocks.map((block) => block.name), ['paragraph'])
    assert.equal(blockPickerAlign('left'), 'start')
    assert.equal(blockPickerAlign('end'), 'end')
    assert.equal(blockPickerAlign(null), 'center')
})

import {
    createSortableEvents,
    moveKey,
    replacePlaceholders,
    sortableHandleAttributes,
} from '../../packages/inertia/resources/js/core/sortable-dnd.ts'

test('sortable helpers move keys, fill messages and give enabled handles their attributes', () => {
    assert.deepEqual(moveKey(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b'])
    assert.equal(replacePlaceholders(':label, position :position of :count', { label: 'Dan', position: 1, count: 2 }), 'Dan, position 1 of 2')
    assert.deepEqual(sortableHandleAttributes(true, false, 'id'), {})
    assert.equal(sortableHandleAttributes(false, true, 'id')['aria-pressed'], true)
    assert.equal(sortableHandleAttributes(false, false, 'id')['aria-describedby'], 'id')
})

test('the drop handler ignores a source that is not one of dnd-kit\'s sortables', () => {
    const announcements = []
    const reorders = []
    let wrapped = 0

    const events = createSortableEvents({
        getOptions: () => ({
            ids: ['a', 'b', 'c'],
            getLabel: (id) => id.toUpperCase(),
            messages: { position: ':label at :position of :count', moved: ':label moved to :position' },
            onReorder: (keys, dragged) => reorders.push([keys, dragged]),
        }),
        announce: (text) => announcements.push(text),
        reorder: (run) => {
            wrapped++
            run()
        },
    })

    // `isSortable()` recognises dnd-kit's sortable entities only. Drops of real sortables are covered by the browser walks.
    events.onDragEnd({ canceled: false, operation: { source: { id: 'c', sortable: { index: 0 } } } })
    assert.deepEqual(reorders, [])
    assert.equal(wrapped, 0)
    assert.deepEqual(announcements, [])
})

import { initialWizardStep, isWizardStepAccessible, nextWizardStep } from '../../packages/inertia/resources/js/core/wizard.ts'

test('a wizard starts on the step in the query string, then on its start step, then on the first', () => {
    const steps = [{ stepKey: 'one', id: 'form.one' }, { stepKey: 'two', id: 'form.two' }, { stepKey: 'three' }]
    const props = { isStepPersistedInQueryString: true, stepQueryStringKey: 'step', startStep: 2 }

    assert.equal(initialWizardStep(steps, props, 'https://example.com/?step=three'), 'three')
    assert.equal(initialWizardStep(steps, props, 'https://example.com/?step=form.one'), 'one')
    assert.equal(initialWizardStep(steps, props, 'https://example.com/?step=missing'), 'two')
    assert.equal(initialWizardStep(steps, { ...props, isStepPersistedInQueryString: false }, 'https://example.com/?step=three'), 'two')
    assert.equal(initialWizardStep([], props, 'https://example.com/'), null)
})

test('the wizard header reaches completed steps, or any when skippable, and the next step comes from the event', () => {
    assert.equal(isWizardStepAccessible(['a', 'b', 'c'], 'c', 1, false), false)
    assert.equal(isWizardStepAccessible(['a', 'b', 'c'], 'a', 1, false), true)
    assert.equal(isWizardStepAccessible(['a', 'b', 'c'], 'c', 0, true), true)
    assert.equal(nextWizardStep({ result: null, events: [{ name: 'next-wizard-step', parameters: { step: 'b' } }] }, ['a', 'b']), 'b')
    assert.equal(nextWizardStep({ result: null, events: [{ name: 'next-wizard-step', parameters: { step: 'z' } }] }, ['a', 'b']), null)
    assert.equal(nextWizardStep({ errors: { 'data.email': ['Required'] } }, ['a', 'b']), null)
})
