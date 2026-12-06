import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
    applyMask,
    formatInput,
    money,
} from '../../packages/inertia/resources/js/core/mask.ts'
import {
    parseDateTimeState,
    toIsoDate,
    toLanguageTag,
    toWeekStartsOn,
    withDate,
    withTime,
} from '../../packages/inertia/resources/js/core/dates.ts'
import {
    acceptsFile,
    formatFileSize,
    moveItem,
    normalizeSearchText,
    rowsFromState,
    splitTags,
    stateFromRows,
} from '../../packages/inertia/resources/js/core/fields.ts'

test('static masks format input as Alpine’s mask plugin does', () => {
    assert.equal(formatInput('99/99/9999', '12252024'), '12/25/2024')
    assert.equal(formatInput('99/99/9999', '12/2'), '12/2')
    assert.equal(formatInput('(999) 999-9999', '5551234567x'), '(555) 123-4567')
    assert.equal(formatInput('aa-999', '1ab234'), 'ab-123')
    assert.equal(formatInput('99-99', 'ab'), '')
})

test('dynamic masks evaluate `$input` and `$money()`', () => {
    assert.equal(applyMask({ code: '$money($input)' }, '1234567.891'), '1,234,567.89')
    assert.equal(applyMask({ code: "$money($input, ',', '.', 2)" }, '1234,5'), '1.234,5')
    assert.equal(
        applyMask({ code: "$input.startsWith('34') ? '9999 999999 99999' : '9999 9999 9999 9999'" }, '341234'),
        '3412 34',
    )
    assert.equal(money('-'), '-')
    assert.equal(applyMask(null, 'free text'), 'free text')
})

test('date-time picker state keeps its time when the date changes, and its date when the time changes', () => {
    assert.deepEqual(parseDateTimeState('2026-12-05 09:30:15'), {
        date: '2026-12-05',
        hour: 9,
        minute: 30,
        second: 15,
    })
    assert.equal(parseDateTimeState(''), null)
    assert.equal(parseDateTimeState('not a date'), null)
    assert.equal(withDate('2026-12-05 09:30:00', '2027-01-02'), '2027-01-02 09:30:00')
    assert.equal(withDate(null, '2027-01-02'), '2027-01-02 00:00:00')
    assert.equal(withTime('2026-12-05 09:30:00', { hour: 23 }, '2000-01-01'), '2026-12-05 23:30:00')
    assert.equal(withTime(null, { minute: 75 }, '2000-01-01'), '2000-01-01 00:59:00')
    assert.equal(toIsoDate('2026-12-31 23:59:59'), '2026-12-31')
    assert.equal(toLanguageTag('pt_BR'), 'pt-BR')
    assert.equal(toWeekStartsOn(1), 1)
    assert.equal(toWeekStartsOn(7), 0)
})

test('tags are split at the split keys and reordered', () => {
    assert.deepEqual(splitTags('a, b,,c ', [',']), ['a', 'b', 'c'])
    assert.deepEqual(splitTags('one two', ['Space']), ['one', 'two'])
    assert.deepEqual(splitTags(' solo ', ['Enter']), ['solo'])
    assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a'])
    assert.deepEqual(moveItem(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b'])
})

test('key-value rows round-trip to state, leaving out rows without a key', () => {
    assert.deepEqual(rowsFromState([{ key: 'a', value: '1' }, { key: 'b', value: null }]), [
        { key: 'a', value: '1' },
        { key: 'b', value: '' },
    ])
    assert.deepEqual(rowsFromState({ a: 1 }), [{ key: 'a', value: '1' }])
    assert.deepEqual(rowsFromState(null), [])
    assert.deepEqual(
        stateFromRows([
            { key: 'a', value: '1' },
            { key: '', value: 'x' },
        ]),
        [{ key: 'a', value: '1' }],
    )
})

test('checkbox list search ignores case and accents', () => {
    assert.equal(normalizeSearchText('  Crème Brûlée '), 'creme brulee')
})

test('uploads are checked against accepted types as `acceptedFileTypes()` lists them', () => {
    const png = { name: 'Photo.PNG', type: 'image/png' }

    assert.equal(acceptsFile(png, null), true)
    assert.equal(acceptsFile(png, ['image/*']), true)
    assert.equal(acceptsFile(png, ['image/png']), true)
    assert.equal(acceptsFile(png, ['.png']), true)
    assert.equal(acceptsFile(png, ['application/pdf', '.pdf']), false)
    assert.equal(formatFileSize(512), '512 bytes')
    assert.equal(formatFileSize(1500), '1.5 KB')
    assert.equal(formatFileSize(2_500_000), '2.5 MB')
})

import {
    addsTagsAtOnce,
    areTagsReorderable,
    keyValueRows,
    newTags,
    reorderingMessage,
    tagsInputKeyAction,
    withoutKeyValueRow,
} from '../../packages/inertia/resources/js/core/fields.ts'
import { evaluateCode, sliderConfigurationKey, sliderOptions } from '../../packages/inertia/resources/js/core/slider.ts'
import { colorPickerTag } from '../../packages/inertia/resources/js/core/color-picker.ts'

test('tags input: new tags, key actions, text added at once and reorderability', () => {
    assert.deepEqual(newTags(['a'], 'a, b,c', [',']), ['b', 'c'])
    assert.equal(tagsInputKeyAction('Enter', '', 0, [',']), 'add')
    assert.equal(tagsInputKeyAction(',', '  ', 0, [',']), null)
    assert.equal(tagsInputKeyAction(' ', 'x', 0, ['Space']), 'add')
    assert.equal(tagsInputKeyAction('Backspace', '', 2, []), 'removeLast')
    assert.equal(tagsInputKeyAction('Backspace', 'x', 2, []), null)
    assert.equal(addsTagsAtOnce('vue', 'insertReplacementText', [], []), true)
    assert.equal(addsTagsAtOnce('vue', undefined, ['vue'], []), true)
    assert.equal(addsTagsAtOnce('a,b', 'insertText', [], [',']), true)
    assert.equal(addsTagsAtOnce('a b', 'insertText', [], ['Space']), true)
    assert.equal(addsTagsAtOnce('ab', 'insertText', [], [',']), false)
    assert.equal(areTagsReorderable(['a', 'b'], true, false), true)
    assert.equal(areTagsReorderable(['a', 'a'], true, false), false)
    assert.equal(areTagsReorderable(['a', 'b'], true, true), false)
})

test('key-value rows keep an empty row to type into, and reordering messages are filled in', () => {
    const rows = keyValueRows({ color: 'red' })

    assert.deepEqual(rows.map(({ key, value }) => ({ key, value })), [{ key: 'color', value: 'red' }])
    assert.equal(keyValueRows(null).length, 1)

    const remaining = withoutKeyValueRow(rows, rows[0].id)
    assert.equal(remaining.length, 1)
    assert.equal(remaining[0].key, '')
    assert.notEqual(remaining[0].id, rows[0].id)
    assert.equal(reorderingMessage(':label moved to :position of :count', 'color', 2, 3), 'color moved to 2 of 3')
})

test('slider options follow the field, with developer JavaScript evaluated', () => {
    const props = { minValue: 0, maxValue: 10, decimalPlaces: 1, isRtl: true, pipsMode: 'steps', tooltips: { code: '[true]' } }
    const options = sliderOptions(props, null)

    assert.equal(options.start, 0)
    assert.equal(options.direction, 'rtl')
    assert.deepEqual(options.range, { min: 0, max: 10 })
    assert.equal(options.format.to(1.26), 1.3)
    assert.deepEqual(options.tooltips, [true])
    assert.equal(options.pips.mode, 'steps')
    assert.deepEqual(evaluateCode([{ code: '1 + 1' }, 3]), [2, 3])
    assert.notEqual(sliderConfigurationKey(props), sliderConfigurationKey({ ...props, step: 2 }))
})

test('colour pickers use the element of their format', () => {
    assert.equal(colorPickerTag('rgba'), 'rgba-string-color-picker')
    assert.equal(colorPickerTag('unknown'), 'hex-color-picker')
    assert.equal(colorPickerTag(null), 'hex-color-picker')
})

import { createOneTimeCodeSubmitter, oneTimeCodeValue } from '../../packages/inertia/resources/js/core/fields.ts'

test('one-time code: digits only, and the form submitted once per complete code', async () => {
    assert.equal(oneTimeCodeValue('12a34567', 6), '123456')
    assert.equal(oneTimeCodeValue(null, 4), '')

    let submits = 0
    const form = { noValidate: true, requestSubmit: () => submits++ }
    const submitter = createOneTimeCodeSubmitter(() => ({ closest: () => form }))
    const tick = () => new Promise((resolve) => setTimeout(resolve, 5))

    submitter.commit('123', 4, true)
    submitter.commit('1234', 4, false)
    await tick()
    assert.equal(submits, 0)

    submitter.commit('1234', 4, true)
    submitter.commit('1234', 4, true)
    await tick()
    assert.equal(submits, 1)

    submitter.reset()
    submitter.commit('1234', 4, true)
    await tick()
    assert.equal(submits, 2)
})

test('the file upload reads its state, names the open actions, queues uploads and describes entries', async () => {
    const { createTaskQueue, filesFromState, uploadActionIdentity, uploadEntryDetails } = await import('../../packages/inertia/resources/js/core/file-upload.ts')

    globalThis.window ??= {}
    assert.deepEqual(filesFromState({ a: 'one.png', b: null }), { a: 'one.png' })
    assert.deepEqual(Object.values(filesFromState('single.png')), ['single.png'])
    assert.deepEqual(filesFromState(null), {})

    const stack = [{ name: 'edit', context: { recordKey: '1' } }, { name: 'attach', arguments: { a: 1 }, data: { x: 2 } }]
    assert.equal(uploadActionIdentity(stack, null), null)
    assert.deepEqual(uploadActionIdentity(stack, 1), {
        name: 'attach', context: {}, arguments: { a: 1 }, data: { x: 2 },
        parents: [{ name: 'edit', context: { recordKey: '1' }, arguments: {}, data: {} }],
    })

    let running = 0
    let maxRunning = 0
    const resolvers = []
    const enqueue = createTaskQueue(() => 2)
    const tasks = [1, 2, 3].map(() => enqueue(() => new Promise((resolve) => {
        running++
        maxRunning = Math.max(maxRunning, running)
        resolvers.push(() => { running--; resolve() })
    })))
    assert.equal(resolvers.length, 2)
    resolvers[0]()
    await tasks[0]
    await new Promise((resolve) => setTimeout(resolve))
    assert.equal(resolvers.length, 3)
    resolvers[1](); resolvers[2]()
    await Promise.all(tasks)
    assert.equal(maxRunning, 2)

    const entry = { key: 'a', name: 'a.png', size: 2048, type: 'image/png', url: null, progress: null, error: null }
    assert.equal(uploadEntryDetails(entry, 'Uploading', (size) => `${size / 1024} KB`), '2 KB')
    assert.equal(uploadEntryDetails({ ...entry, progress: 0.5 }, 'Uploading', String), 'Uploading 50%')
    assert.equal(uploadEntryDetails({ ...entry, error: 'Too big' }, 'Uploading', String), 'Too big')
})

test('the image editor versions edited file names and sets up its ratios and output', async () => {
    const { aspectRatioValue, editedFileName, imageEditorSetup } = await import('../../packages/inertia/resources/js/core/image-editor.ts')

    assert.equal(editedFileName('photo.jpg', false), 'photo-v1.jpg')
    assert.equal(editedFileName('photo-v1.jpg', false), 'photo-v2.jpg')
    assert.equal(editedFileName('logo.svg', false), 'logo-v1.png')
    assert.equal(editedFileName('photo.jpg', true), 'photo-v1.png')
    assert.ok(Number.isNaN(aspectRatioValue('NaN')))

    const setup = imageEditorSetup({ file: { name: 'a.jpg', type: 'image/jpeg' }, config: { automaticallyOpenForAspectRatio: null }, aspectRatios: { '1:1': 1 }, hasCircleCropper: true, isAvatar: false, viewportWidth: 200, viewportHeight: 100, mode: 1, emptyFillColor: null })
    assert.equal(setup.initialRatio, 2)
    assert.equal(setup.outputType, 'image/png')
    assert.equal(setup.outputName, 'a-v1.png')
    assert.equal(setup.isFrame, true)
    assert.deepEqual(setup.ratios, [['1:1', 1]])
})
