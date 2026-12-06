<script setup lang="ts">
import { FieldWrapper, useField } from '@filament/vue'
import { computed } from 'vue'

/**
 * A star rating field (`Filament\Tests\Fixtures\Inertia\CustomComponents\StarRating`, view `fixtures.star-rating`), built
 * like an application's component: only this file is compiled, against the import map's `@filament/vue`.
 */
const { id, state, setState, onBlur, error, isDisabled, props } = useField<
    number | null
>()

const stars = computed(() =>
    Array.from(
        { length: (props.value.max as number) ?? 5 },
        (_, index) => index + 1,
    ),
)

function choose(value: number) {
    setState(value)
    onBlur()
}
</script>

<template>
    <FieldWrapper>
        <div
            :id="id"
            role="radiogroup"
            :aria-invalid="error ? 'true' : undefined"
            class="fixture-rating"
            style="display: flex; gap: 0.25rem"
        >
            <button
                v-for="value in stars"
                :key="value"
                type="button"
                role="radio"
                :aria-checked="state === value"
                :aria-label="`${value} stars`"
                :data-star="value"
                :disabled="isDisabled"
                :style="{
                    fontSize: '1.5rem',
                    color:
                        (state ?? 0) >= value
                            ? 'var(--warning-500)'
                            : 'var(--gray-300)',
                }"
                @click="choose(value)"
            >
                ★
            </button>
        </div>
    </FieldWrapper>
</template>
