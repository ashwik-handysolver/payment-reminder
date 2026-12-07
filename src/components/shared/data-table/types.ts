import type { RowData } from '@tanstack/react-table'

declare module '@tanstack/react-table' {
  // Declaration merging must repeat the library's generic signature.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Human label for column visibility menu and skeletons. */
    label?: string
    /** Numbers align right so digits line up. */
    align?: 'left' | 'right' | 'center'
    /** Extra classes for body cells. */
    cellClassName?: string
    /** Skeleton bar width while loading, e.g. "w-24". */
    skeletonWidth?: string
  }
}

export type Density = 'comfortable' | 'compact'
