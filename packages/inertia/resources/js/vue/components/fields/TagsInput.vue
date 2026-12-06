<script setup lang="ts">
import { computed, ref } from 'vue'
import {
    addsTagsAtOnce,
    areTagsReorderable,
    newTags,
    splitTags,
    tagsInputKeyAction,
} from '../../../core/fields.ts'
import { isFilled, plainText } from '../../../core/text.ts'
import type { ComponentNode } from '../../../core/types.ts'
import { useFieldState } from '../../context.ts'
import { SortableItem, SortableList, withoutRole } from '../../sortable.ts'
import FieldWrapper from './FieldWrapper.vue'
import InputWrapper from './InputWrapper.vue'
import {
    useAccessibilityAttributes,
    useInlineAffixes,
    useLiveUpdates,
} from './field.ts'

/**
 * A tags input, with the markup of `TagsInput::toEmbeddedHtml()`: the text input, the suggestions as a `<datalist>`,
 * and the tags as badges with delete buttons, reorderable by dragging when `reorderable()`.
 */
const props = defineProps<{ node: ComponentNode }>()

const p = computed(() => props.node.props)
const [state, setState] = useFieldState<string[] | null>(
    () => props.node.statePath,
)
const accessibilityAttributes = useAccessibilityAttributes(() => props.node)
const live = useLiveUpdates(() => props.node)
const affixes = useInlineAffixes(() => props.node)
const newTag = ref('')
const announcement = ref('')
const tags = computed(() =>
    Array.isArray(state.value) ? state.value.map(String) : [],
)
const splitKeys = computed<string[]>(() => p.value.splitKeys ?? [])
const isDisabled = computed(() => Boolean(p.value.isDisabled))
const suggestions = computed<string[]>(() =>
    (p.value.suggestions ?? []).filter(
        (suggestion: string) => !tags.value.includes(suggestion),
    ),
)

function update(next: string[]): void {
    const previous = state.value

    setState(next)
    live.onChange(previous)
    live.onBlur()
}

function addTags(text: string): void {
    const additions = newTags(tags.value, text, splitKeys.value)

    newTag.value = ''

    if (additions.length === 0) {
        return
    }

    update([...tags.value, ...additions])
    announcement.value = String(p.value.tagAddedMessage ?? '').replace(
        ':tag',
        additions.join(', '),
    )
}

function deleteTag(tag: string): void {
    update(tags.value.filter((existing) => existing !== tag))
    announcement.value = String(p.value.tagRemovedMessage ?? '').replace(
        ':tag',
        tag,
    )
}

function onKeyDown(event: KeyboardEvent): void {
    const action = tagsInputKeyAction(
        event.key,
        newTag.value,
        tags.value.length,
        splitKeys.value,
    )

    if (action === 'add') {
        event.preventDefault()
        addTags(newTag.value)
    } else if (action === 'removeLast') {
        deleteTag(tags.value[tags.value.length - 1])
    }
}

function onInput(event: Event): void {
    const input = event.target as HTMLInputElement
    const text = input.value

    // A suggestion picked from the datalist, or text holding a split character, is added at once.
    if (
        addsTagsAtOnce(
            text,
            (event as InputEvent).inputType,
            suggestions.value,
            splitKeys.value,
        )
    ) {
        addTags(text)
        input.value = ''

        return
    }

    newTag.value = text
}

function onPaste(event: ClipboardEvent): void {
    const text = event.clipboardData?.getData('text') ?? ''

    if (splitTags(text, splitKeys.value).length > 1) {
        event.preventDefault()
        addTags(text)
    }
}
</script>

<template>
    <FieldWrapper :node="node" class="fi-fo-tags-input-wrp">
        <InputWrapper
            :node="node"
            :class="['fi-fo-tags-input', { 'fi-disabled': isDisabled }]"
        >
            <div
                role="group"
                :aria-describedby="accessibilityAttributes['aria-describedby']"
                :aria-label="isFilled(p.label) ? plainText(p.label) : undefined"
            >
                <input
                    v-if="!(isDisabled && tags.length > 0)"
                    :aria-describedby="
                        accessibilityAttributes['aria-describedby']
                    "
                    autocomplete="off"
                    :autofocus="p.isAutofocused"
                    :disabled="isDisabled"
                    :id="p.id"
                    :list="`${p.id}-suggestions`"
                    :placeholder="
                        isFilled(p.placeholder)
                            ? plainText(p.placeholder)
                            : undefined
                    "
                    type="text"
                    :class="[
                        'fi-input',
                        {
                            'fi-input-has-inline-prefix':
                                affixes.hasInlinePrefix,
                            'fi-input-has-inline-suffix':
                                affixes.hasInlineSuffix,
                        },
                    ]"
                    :value="newTag"
                    @input="onInput"
                    @keydown="onKeyDown"
                    @blur="addTags(newTag)"
                    @paste="onPaste"
                />

                <div aria-live="polite" class="fi-sr-only">
                    {{ announcement }}
                </div>

                <datalist :id="`${p.id}-suggestions`">
                    <option
                        v-for="suggestion in suggestions"
                        :key="suggestion"
                        :value="suggestion"
                    />
                </datalist>

                <div v-if="tags.length > 0" class="fi-fo-tags-input-tags-ctn">
                    <SortableList
                        :ids="tags"
                        :is-enabled="
                            areTagsReorderable(
                                tags,
                                Boolean(p.isReorderable),
                                isDisabled,
                            )
                        "
                        @reorder="(keys: string[]) => update(keys)"
                    >
                        <SortableItem
                            v-for="(tag, index) in tags"
                            :id="tag"
                            :key="`${tag}-${index}`"
                            v-slot="sortable"
                        >
                            <span
                                :ref="
                                    (element) => {
                                        sortable.itemRef(element)
                                        sortable.handleRef(element)
                                    }
                                "
                                v-bind="withoutRole(sortable.handleAttributes)"
                                :class="[
                                    p.badgeClass,
                                    {
                                        'fi-sortable-ghost':
                                            sortable.isDragging,
                                    },
                                ]"
                                :style="p.badgeStyle ?? undefined"
                            >
                                <span class="fi-badge-label-ctn">
                                    <span class="fi-badge-label">
                                        {{ p.tagPrefix }}<span>{{ tag }}</span
                                        >{{ p.tagSuffix }}
                                    </span>
                                </span>

                                <button
                                    v-if="!isDisabled"
                                    type="button"
                                    :aria-label="`${p.deleteLabel}: ${tag}`"
                                    class="fi-badge-delete-btn"
                                    @click.stop="deleteTag(tag)"
                                >
                                    <span
                                        aria-hidden="true"
                                        class="fi-badge-delete-btn-icon"
                                    />
                                </button>
                            </span>
                        </SortableItem>
                    </SortableList>
                </div>
            </div>
        </InputWrapper>
    </FieldWrapper>
</template>
