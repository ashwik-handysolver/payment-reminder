import type { ColumnDef } from '@tanstack/react-table'

import { Checkbox } from '@/components/ui/checkbox'

/** Leading checkbox column for row selection. */
export function selectColumn<TData>(): ColumnDef<TData> {
  return {
    id: '__select',
    size: 40,
    enableSorting: false,
    enableHiding: false,
    meta: { label: 'Select', cellClassName: 'w-10 pr-0' },
    header: ({ table }) => (
      <Checkbox
        aria-label="Select all rows on this page"
        disabled={table.getRowModel().rows.length === 0}
        checked={
          table.getIsAllPageRowsSelected()
            ? true
            : table.getIsSomePageRowsSelected()
              ? 'indeterminate'
              : false
        }
        onCheckedChange={(v) => {
          table.toggleAllPageRowsSelected(v === true)
        }}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label="Select row"
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onClick={(e) => {
          e.stopPropagation()
        }}
        onCheckedChange={(v) => {
          row.toggleSelected(v === true)
        }}
      />
    ),
  }
}
