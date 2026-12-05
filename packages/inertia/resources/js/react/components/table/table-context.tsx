import { createContext, useContext } from 'react'

/**
 * What a table's cells need from the table they are in: the host the table belongs to, named in requests that
 * are not actions (`{relationManager: key}`, `{widget: key}`, or nothing for the page's own table), and a reload
 * of the table's data after a cell saved its state.
 */
export type TableContextValue = {
    host: Record<string, string>
    reload: (onFinish: () => void) => void
}

export const TableContext = createContext<TableContextValue>({
    host: {},
    reload: (onFinish) => onFinish(),
})

export function useTable(): TableContextValue {
    return useContext(TableContext)
}
