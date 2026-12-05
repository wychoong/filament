import {
    Tooltip as TooltipRoot,
    TooltipContent,
    TooltipTrigger,
} from '@ui-sdk/react/tooltip'
import { cloneElement, type ReactElement, type ReactNode } from 'react'
import type { Text } from '../../core/types.ts'
import { isFilled, textProps } from '../utilities.tsx'

/**
 * Filament's tooltip, as `x-tooltip` renders it in Blade: a `tippy-box` with the theme of the page
 * (`light`, or `dark` when the page is dark) around a `tippy-content`, so the existing tooltip styles
 * apply. UI SDK's `Tooltip` provides the behaviour (hover and focus, Escape, positioning in the top
 * layer, ARIA); it stays behind this component so it can be swapped.
 *
 * `render` is the trigger's element, which keeps its own tag and classes; `children` are its content.
 * Without content, and unless it is opened by `open`, the trigger is rendered alone, or, with
 * `isAlwaysMounted` (for a trigger whose tooltip can open later, such as a copy message), kept as a
 * trigger whose tooltip is disabled, so the element is not replaced when it opens.
 */
export function Tooltip({
    content,
    render,
    children,
    open,
    onOpenChange,
    isAlwaysMounted = false,
}: {
    content: Text
    render: ReactElement
    children?: ReactNode
    open?: boolean
    onOpenChange?: (open: boolean) => void
    isAlwaysMounted?: boolean
}) {
    const isEnabled = isFilled(content) || Boolean(open)

    if (!isEnabled && !isAlwaysMounted) {
        return children === undefined
            ? render
            : cloneElement(render, undefined, children)
    }

    const theme = document.documentElement.classList.contains('dark')
        ? 'dark'
        : 'light'

    return (
        <TooltipRoot
            closeOnPress={false}
            type="description"
            disabled={!isEnabled}
            open={open}
            onOpenChange={
                onOpenChange ? (next) => onOpenChange(next) : undefined
            }
        >
            <TooltipTrigger
                render={(triggerProps: Record<string, any>) =>
                    cloneElement(
                        render,
                        mergeTriggerProps(
                            triggerProps,
                            render.props as Record<string, any>,
                        ),
                    )
                }
            >
                {children}
            </TooltipTrigger>
            {/* Spans, since the trigger can be inside a cell's link or button, where only phrasing content is valid. */}
            <TooltipContent
                side="top"
                sideOffset={8}
                render={
                    <span
                        className="fi-tooltip tippy-box"
                        data-theme={theme}
                        data-state="visible"
                    />
                }
            >
                <span className="tippy-content" {...textProps(content)} />
            </TooltipContent>
        </TooltipRoot>
    )
}

/**
 * Merges the trigger's props into the element's own: classes and styles are combined, the element's event
 * handlers run before the trigger's (which are skipped when the element's handler prevents the default),
 * and the trigger's `type="button"` is dropped, since the element keeps its own tag.
 */
function mergeTriggerProps(
    { type: _type, ...triggerProps }: Record<string, any>,
    elementProps: Record<string, any>,
): Record<string, any> {
    const props: Record<string, any> = { ...triggerProps }

    for (const [key, value] of Object.entries(elementProps)) {
        const triggerValue = props[key]

        if (value === undefined) {
            continue
        }

        if (key === 'className' && triggerValue) {
            props.className = `${triggerValue} ${value}`
        } else if (key === 'style' && triggerValue) {
            props.style = { ...triggerValue, ...value }
        } else if (
            /^on[A-Z]/.test(key) &&
            typeof value === 'function' &&
            typeof triggerValue === 'function'
        ) {
            props[key] = (event: { defaultPrevented?: boolean }) => {
                value(event)

                if (!event?.defaultPrevented) {
                    triggerValue(event)
                }
            }
        } else if (key !== 'children' || props.children === undefined) {
            props[key] = value
        }
    }

    return props
}
