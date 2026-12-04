import { usePage } from '../context.tsx'
import { classNames } from '../utilities.tsx'

export type IconProps = {
    icon: string | null | undefined
    size?: string | null
    className?: string | null
}

/**
 * Renders an icon resolved on the server (see `Filament\Support\Frontend\IconRegistry`) with the
 * same `fi-icon` and size classes as `generate_icon_html()`.
 */
export function Icon({ icon, size = 'md', className }: IconProps) {
    const { icons } = usePage()

    if (!icon) {
        return null
    }

    const definition = icons[icon]

    if (!definition) {
        return null
    }

    const iconClassName = classNames(
        'fi-icon',
        size ? `fi-size-${size}` : null,
        className,
    )

    if (definition.type === 'img') {
        return <img src={definition.src} alt="" className={iconClassName} />
    }

    if (definition.type === 'html') {
        return (
            <span
                className={iconClassName}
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
            className={iconClassName}
            dangerouslySetInnerHTML={{ __html: definition.content }}
        />
    )
}
