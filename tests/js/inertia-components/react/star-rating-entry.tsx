import { EntryWrapper, useRecordState } from '@filament/react'

/** An infolist entry showing a rating inside Filament's entry wrapper (view `fixtures.star-rating-entry`). */
export default function RatingEntry() {
    const rating = useRecordState<number | null>() ?? 0

    return (
        <EntryWrapper>
            <span className="fixture-rating-entry">
                {'★'.repeat(rating)} ({rating} / 5)
            </span>
        </EntryWrapper>
    )
}
