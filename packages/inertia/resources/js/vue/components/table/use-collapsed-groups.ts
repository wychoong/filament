import { shallowRef, watch } from 'vue'
import {
    collapsedGroups,
    type GroupingNode,
} from '../../../core/table-structure.ts'

/**
 * Which groups are collapsed (`collapsedGroups` in the shared core): by title, all collapsed at first when
 * `collapsedGroupsByDefault()`, reset when the grouping changes.
 */
export function useCollapsedGroups(
    getGrouping: () => GroupingNode | null | undefined,
    getTitles: () => Array<string | null>,
) {
    const collapsed = shallowRef(
        collapsedGroups.initial(getGrouping(), getTitles()),
    )

    watch(
        () => getGrouping()?.group,
        () => {
            collapsed.value = collapsedGroups.initial(
                getGrouping(),
                getTitles(),
            )
        },
    )

    return {
        isCollapsed: (title: string | null | undefined) =>
            collapsedGroups.isCollapsed(collapsed.value, title ?? null),
        toggle: (title: string | null | undefined) => {
            collapsed.value = collapsedGroups.toggle(
                collapsed.value,
                title ?? null,
            )
        },
    }
}
