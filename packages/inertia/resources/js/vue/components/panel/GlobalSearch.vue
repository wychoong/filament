<script setup lang="ts">
import { router } from '@inertiajs/core'
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import {
    createGlobalSearch,
    globalSearchArrowTarget,
    type GlobalSearchNode,
    type GlobalSearchResults,
    listenToGlobalSearchKeyBindings,
    visitsResultInPage,
} from '../../../core/global-search.ts'
import { isFilled } from '../../../core/text.ts'
import Icon from '../Icon.vue'
import TextContent from '../TextContent.vue'

/**
 * The panel's global search field (`filament-panels::livewire.global-search`): the search term is sent to the page's
 * `global-search` endpoint, debounced as the panel configures it (`core/global-search.ts`), and the results come back
 * as data. Arrow keys move between the field and the results, Escape closes them, and the panel's key bindings focus
 * the field.
 */
const props = defineProps<{ search: GlobalSearchNode }>()

const id = `global-search-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`
const query = ref('')
const results = ref<GlobalSearchResults | null>(null)
const isOpen = ref(false)
const status = ref('')
const input = ref<HTMLInputElement | null>(null)
const container = ref<HTMLDivElement | null>(null)

const client = createGlobalSearch({
    search: props.search,
    onResults: (nextResults) => {
        results.value = nextResults
        isOpen.value = nextResults !== null
    },
    onStatus: (nextStatus) => {
        status.value = nextStatus
    },
})

let stopListening = () => {}

watch(
    () => props.search.keyBindings,
    (keyBindings) => {
        stopListening()
        stopListening = listenToGlobalSearchKeyBindings(keyBindings, () =>
            input.value?.focus(),
        )
    },
    { immediate: true },
)

const dismiss = (event: MouseEvent) => {
    if (!container.value?.contains(event.target as Node)) {
        isOpen.value = false
    }
}

onMounted(() => document.addEventListener('click', dismiss))

onBeforeUnmount(() => {
    client.destroy()
    stopListening()
    document.removeEventListener('click', dismiss)
})

function onInput(event: Event): void {
    query.value = (event.target as HTMLInputElement).value
    client.setQuery(query.value)
}

function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
        if (isOpen.value) {
            event.preventDefault()
            isOpen.value = false
            input.value?.focus()
        }

        return
    }

    const links = Array.from(
        container.value?.querySelectorAll<HTMLElement>(
            '.fi-global-search-result-link',
        ) ?? [],
    )
    const target = globalSearchArrowTarget(
        event.key,
        links,
        document.activeElement,
    )

    if (target === null) {
        return
    }

    event.preventDefault()
    isOpen.value = true
    ;(target === 'input' ? input.value : target)?.focus()
}

function onFocusIn(event: FocusEvent): void {
    if (event.target === input.value && results.value) {
        isOpen.value = true
    }
}

function visit(event: MouseEvent, url: string): void {
    isOpen.value = false

    if (!visitsResultInPage(event, url, window.location.href)) {
        return
    }

    event.preventDefault()
    router.visit(url)
}
</script>

<template>
    <div class="fi-global-search-ctn">
        <div
            ref="container"
            class="fi-global-search"
            @keydown="onKeyDown"
            @focusin="onFocusIn"
        >
            <div class="fi-global-search-field">
                <label :for="`${id}-input`" class="fi-sr-only">{{
                    search.label
                }}</label>

                <div class="fi-input-wrp">
                    <div
                        class="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-inline"
                    >
                        <Icon :icon="search.icon" class="fi-color-gray" />
                    </div>

                    <div class="fi-input-wrp-content-ctn">
                        <input
                            ref="input"
                            autocomplete="off"
                            maxlength="1000"
                            :placeholder="search.placeholder"
                            type="search"
                            :id="`${id}-input`"
                            :aria-controls="`${id}-results`"
                            :aria-describedby="`${id}-instructions`"
                            class="fi-input fi-input-has-inline-prefix"
                            :value="query"
                            @input="onInput"
                        />
                    </div>

                    <div
                        v-if="isFilled(search.suffix)"
                        class="fi-input-wrp-suffix fi-inline fi-input-wrp-suffix-has-label"
                    >
                        <span class="fi-input-wrp-label">{{
                            search.suffix
                        }}</span>
                    </div>
                </div>
            </div>

            <p :id="`${id}-instructions`" class="fi-sr-only">
                {{ search.instructions }}
            </p>

            <p role="status" aria-atomic="true" class="fi-sr-only">
                {{ status }}
            </p>

            <div
                :id="`${id}-results`"
                role="region"
                :aria-label="search.resultsLabel"
                :data-query="results?.query ?? ''"
                :data-has-results="results ? 'true' : 'false'"
                :style="isOpen ? undefined : { display: 'none' }"
                :inert="!isOpen"
                :aria-hidden="isOpen ? 'false' : 'true'"
                class="fi-global-search-results-ctn"
                @mousedown.prevent
            >
                <template v-if="results">
                    <p
                        v-if="results.categories.length === 0"
                        class="fi-global-search-no-results-message"
                    >
                        {{ results.message }}
                    </p>
                    <ul v-else class="fi-global-search-results">
                        <li
                            v-for="(category, groupIndex) in results.categories"
                            :key="category.label"
                            class="fi-global-search-result-group"
                        >
                            <h3
                                :id="`${id}-group-${groupIndex}`"
                                class="fi-global-search-result-group-header"
                            >
                                {{ category.label }}
                            </h3>

                            <ul class="fi-global-search-result-group-results">
                                <li
                                    v-for="(
                                        result, resultIndex
                                    ) in category.results"
                                    :key="`${result.url}-${resultIndex}`"
                                    class="fi-global-search-result"
                                >
                                    <a
                                        :href="result.url"
                                        class="fi-global-search-result-link"
                                        @click="visit($event, result.url)"
                                    >
                                        <TextContent
                                            tag="h4"
                                            :id="`${id}-group-${groupIndex}-result-${resultIndex}`"
                                            class="fi-global-search-result-heading"
                                            :text="result.title"
                                        />

                                        <dl
                                            v-if="result.details.length > 0"
                                            class="fi-global-search-result-details"
                                        >
                                            <div
                                                v-for="(
                                                    detail, detailIndex
                                                ) in result.details"
                                                :key="detailIndex"
                                                class="fi-global-search-result-detail"
                                            >
                                                <dt
                                                    v-if="detail.label !== null"
                                                    class="fi-global-search-result-detail-label"
                                                >
                                                    {{ detail.label }}:
                                                </dt>
                                                <dd
                                                    class="fi-global-search-result-detail-value"
                                                >
                                                    {{ detail.value }}
                                                </dd>
                                            </div>
                                        </dl>
                                    </a>
                                </li>
                            </ul>
                        </li>
                    </ul>
                </template>
            </div>
        </div>
    </div>
</template>
