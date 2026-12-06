<script setup lang="ts">
import PaginationItem from './PaginationItem.vue'
import type { PaginationNode, TableNode } from './types.ts'

defineProps<{ pagination: PaginationNode; icons: TableNode['iconKeys'] }>()

const emit = defineEmits<{ page: [page: number]; perPage: [perPage: string] }>()

const onPerPage = (event: Event) => emit('perPage', (event.target as HTMLSelectElement).value)
</script>

<template>
    <nav :aria-label="pagination.label" class="fi-pagination">
        <button
            v-if="!pagination.onFirstPage"
            type="button"
            rel="prev"
            :class="[pagination.buttonClass, 'fi-pagination-previous-btn']"
            @click="emit('page', pagination.currentPage - 1)"
        >
            <span>{{ pagination.previousLabel }}</span>
        </button>

        <span v-if="pagination.overview" class="fi-pagination-overview">{{ pagination.overview }}</span>

        <div v-if="pagination.perPageOptions.length > 1" class="fi-pagination-records-per-page-select-ctn">
            <label class="fi-pagination-records-per-page-select fi-compact">
                <div class="fi-input-wrp">
                    <div class="fi-input-wrp-content-ctn">
                        <select class="fi-select-input" :value="String(pagination.perPage)" @change="onPerPage">
                            <option v-for="option in pagination.perPageOptions" :key="option.value" :value="option.value">
                                {{ option.label }}
                            </option>
                        </select>
                    </div>
                </div>
                <span class="fi-sr-only">{{ pagination.perPageLabel }}</span>
            </label>

            <label class="fi-pagination-records-per-page-select">
                <div class="fi-input-wrp">
                    <div class="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-input-wrp-prefix-has-label">
                        <span class="fi-input-wrp-label">{{ pagination.perPageLabel }}</span>
                    </div>
                    <div class="fi-input-wrp-content-ctn">
                        <select class="fi-select-input" :value="String(pagination.perPage)" @change="onPerPage">
                            <option v-for="option in pagination.perPageOptions" :key="option.value" :value="option.value">
                                {{ option.label }}
                            </option>
                        </select>
                    </div>
                </div>
            </label>
        </div>

        <button
            v-if="pagination.hasMorePages"
            type="button"
            rel="next"
            :class="[pagination.buttonClass, 'fi-pagination-next-btn']"
            @click="emit('page', pagination.currentPage + 1)"
        >
            <span>{{ pagination.nextLabel }}</span>
        </button>

        <ol v-if="pagination.hasPages" class="fi-pagination-items">
            <PaginationItem
                v-if="!pagination.onFirstPage"
                :aria-label="pagination.previousLabel"
                :icon="icons.previous"
                rel="prev"
                @click="emit('page', pagination.currentPage - 1)"
            />

            <template v-for="(page, index) in pagination.pages" :key="page.page ?? `separator-${index}`">
                <PaginationItem v-if="page.page === null" :label="page.label" is-disabled />
                <PaginationItem
                    v-else
                    :label="page.label"
                    :aria-label="page.ariaLabel"
                    :is-active="page.isActive"
                    @click="emit('page', page.page as number)"
                />
            </template>

            <PaginationItem
                v-if="pagination.hasMorePages"
                :aria-label="pagination.nextLabel"
                :icon="icons.next"
                rel="next"
                @click="emit('page', pagination.currentPage + 1)"
            />
        </ol>
    </nav>
</template>
