import { useRecordState } from '@filament/react'

/** A table column showing a record's rating as stars (view `fixtures.star-rating-column`). */
export default function RatingColumn() {
    const rating = useRecordState<number | null>() ?? 0

    return (
        <div className="fi-ta-text fixture-rating-column" data-rating={rating}>
            <span style={{ color: 'var(--warning-500)' }}>
                {'★'.repeat(rating)}
            </span>
            <span style={{ color: 'var(--gray-300)' }}>
                {'★'.repeat(Math.max(0, 5 - rating))}
            </span>
        </div>
    )
}
