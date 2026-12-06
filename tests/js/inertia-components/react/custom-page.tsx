import { Page } from '@filament/react'

/** A page component (view `fixtures.custom-page`) inside Filament's page layout, with its header actions. */
export default function CustomPage(props: {
    page: { viewData?: { greeting?: string } }
}) {
    return (
        <Page {...props}>
            <div className="fixture-custom-page">
                {props.page.viewData?.greeting ?? 'No greeting'}
            </div>
        </Page>
    )
}
