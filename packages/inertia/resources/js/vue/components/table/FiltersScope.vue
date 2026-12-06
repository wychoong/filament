<script setup lang="ts">
import { provide, shallowRef, watch } from 'vue'
import { createFormStore } from '../../../core/form-store.ts'
import { PAGE_CONTEXT, usePage } from '../../context.ts'
import type { FiltersNode } from './types.ts'

/**
 * The store an embedded table's filters form is bound to: its own, seeded from the filters the table was loaded
 * with, so the filters of a relation manager or a widget do not share the page table's state path. They are sent in
 * the query string under the table's prefix when applied, never in the page's form state.
 */
const props = defineProps<{ filters: FiltersNode; isScoped: boolean }>()

const page = usePage()

if (props.isScoped) {
    const store = createFormStore({ [props.filters.statePath]: props.filters.state ?? {} })
    const version = shallowRef(0)

    store.subscribe(() => {
        version.value++
    })

    watch(
        () => props.filters.state,
        (state) => store.set(props.filters.statePath, state ?? {}),
    )

    provide(
        PAGE_CONTEXT,
        Object.create(page, {
            store: { get: () => store },
            version: { get: () => version.value },
            errors: { get: () => ({}) },
            setState: { value: (statePath: string, value: unknown) => store.set(statePath, value) },
            refreshSchema: { value: () => {} },
        }),
    )
}
</script>

<template>
    <slot />
</template>
