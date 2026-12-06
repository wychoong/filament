import { Section, useNodeProps } from '@filament/react'

/** A dashboard widget in Filament's section card (view `fixtures.star-rating-widget`). */
export default function RatingWidget() {
    const { viewData } = useNodeProps<{ viewData: { average: number } }>()

    return (
        <Section heading="Average rating" description="Across all rated posts">
            <p className="fixture-rating-widget">{viewData.average} / 5</p>
        </Section>
    )
}
