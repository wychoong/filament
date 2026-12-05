import type { HTMLAttributes, Ref } from 'react'
import { usePage } from '../context.tsx'
import { classNames, parseStyle } from '../utilities.tsx'

export type IconProps = Omit<
    HTMLAttributes<HTMLElement>,
    'className' | 'style'
> & {
    icon: string | null | undefined
    size?: string | null
    className?: string | null
    /** A CSS declaration string built on the server, such as the CSS variables of a custom colour. */
    style?: string | null
    ref?: Ref<any>
}

/**
 * Renders an icon resolved on the server (see `Filament\Support\Frontend\IconRegistry`) with the
 * same `fi-icon` and size classes as `generate_icon_html()`. Other props and the ref are passed to the
 * icon's element, so it can be a tooltip's trigger.
 */
export function Icon({
    icon,
    size = 'md',
    className,
    style,
    ref,
    ...elementProps
}: IconProps) {
    const { icons } = usePage()

    if (!icon) {
        return null
    }

    const definition = icons[icon]

    if (!definition) {
        return null
    }

    const sharedProps = {
        ...elementProps,
        ref,
        className: classNames(
            'fi-icon',
            size ? `fi-size-${size}` : null,
            className,
        ),
        style: parseStyle(style),
    }

    if (definition.type === 'img') {
        return <img {...sharedProps} src={definition.src} alt="" />
    }

    if (definition.type === 'html') {
        return (
            <span
                {...sharedProps}
                dangerouslySetInnerHTML={{ __html: definition.content }}
            />
        )
    }

    const { class: _, ...attributes } = definition.attributes as Record<
        string,
        string
    >

    return (
        <svg
            {...Object.fromEntries(
                Object.entries(attributes).map(([name, value]) => [
                    /^(aria|data)-/.test(name)
                        ? name
                        : name.replace(
                              /[-:]([a-z])/g,
                              (_match, letter: string) => letter.toUpperCase(),
                          ),
                    value,
                ]),
            )}
            {...(sharedProps as object)}
            dangerouslySetInnerHTML={{ __html: definition.content }}
        />
    )
}
