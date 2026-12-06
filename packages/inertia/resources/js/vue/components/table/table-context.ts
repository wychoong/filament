import { inject, type InjectionKey } from 'vue'

/**
 * What a table's cells need from the table they are in: the host the table belongs to, named in requests that are
 * not actions, and a reload of the table's data after a cell saved its state.
 */
export type TableContextValue = {
    host: Record<string, string>
    reload: (onFinish: () => void) => void
}

export const TABLE_CONTEXT: InjectionKey<TableContextValue> = Symbol('filament-table')

export function useTable(): TableContextValue {
    return inject(TABLE_CONTEXT, { host: {}, reload: (onFinish) => onFinish() })
}
