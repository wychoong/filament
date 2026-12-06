import { FieldWrapper, useField } from '@filament/react'

/**
 * A star rating field (`Filament\Tests\Fixtures\Inertia\CustomComponents\StarRating`, view `fixtures.star-rating`), built
 * like an application's component: only this file is compiled, against the import map's `@filament/react`.
 */
export default function Rating() {
    const { id, state, setState, onBlur, error, isDisabled, props } = useField<
        number | null
    >()
    const max = (props.max as number) ?? 5

    return (
        <FieldWrapper>
            <div
                id={id}
                role="radiogroup"
                aria-invalid={error ? 'true' : undefined}
                className="fixture-rating"
                style={{ display: 'flex', gap: '0.25rem' }}
            >
                {Array.from({ length: max }, (_, index) => index + 1).map(
                    (value) => (
                        <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={state === value}
                            aria-label={`${value} stars`}
                            data-star={value}
                            disabled={isDisabled}
                            onClick={() => {
                                setState(value)
                                onBlur()
                            }}
                            style={{
                                fontSize: '1.5rem',
                                color:
                                    (state ?? 0) >= value
                                        ? 'var(--warning-500)'
                                        : 'var(--gray-300)',
                            }}
                        >
                            ★
                        </button>
                    ),
                )}
            </div>
        </FieldWrapper>
    )
}
