import { ChevronsUpDown, LogOut, Settings } from 'lucide-react'
import { Link } from 'react-router'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/cn'

import { type SyncHealth, useWorkspace } from './useWorkspace'

const DOT: Record<SyncHealth, string> = {
  ok: 'bg-success-solid',
  warning: 'bg-due-solid',
  down: 'bg-critical-solid',
}

/**
 * The organisation, its Tally sync health and the signed-in user. Expanded: org name with
 * a health dot over a user row. Collapsed: just the avatar, with the dot on it.
 */
export function SidebarFooter({ collapsed }: { collapsed: boolean }) {
  const { data } = useWorkspace()
  const sync = data?.sync
  const dot = sync && (
    <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', DOT[sync.health])} />
  )

  const trigger = (
    <DropdownMenuTrigger
      aria-label={
        data
          ? `${data.user.name}, ${data.orgName}. ${sync?.label ?? ''}. Account menu`
          : 'Account menu'
      }
      className={cn(
        'flex w-full items-center gap-3 rounded-sm text-left',
        'transition-fast transition-colors hover:bg-sidebar-hover',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        collapsed ? 'size-10 justify-center' : 'p-2',
      )}
    >
      <span className="relative grid size-7 shrink-0 place-items-center rounded-full bg-sidebar-hover text-micro text-sidebar-ink ring-1 ring-sidebar-rule">
        {data?.user.initials}
        {collapsed && dot && (
          <span className="absolute -right-0.5 -bottom-0.5 grid size-2.5 place-items-center rounded-full bg-sidebar">
            {dot}
          </span>
        )}
      </span>
      {!collapsed && (
        <>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm text-sidebar-ink">{data?.user.name ?? ' '}</span>
            <span className="flex min-w-0 items-center gap-1.5 text-note text-sidebar-ink-muted">
              {dot}
              <span className="truncate">{data?.orgName ?? ' '}</span>
            </span>
          </span>
          <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-sidebar-ink-muted" />
        </>
      )}
    </DropdownMenuTrigger>
  )

  return (
    <DropdownMenu>
      {collapsed ? (
        <Tooltip content={data ? `${data.orgName} · ${sync?.label ?? ''}` : 'Account'} side="right">
          {trigger}
        </Tooltip>
      ) : (
        trigger
      )}
      <DropdownMenuContent side={collapsed ? 'right' : 'top'} align="start" className="w-60">
        {/* Plain text, not DropdownMenuLabel: that one is a micro-label (uppercase). */}
        <div className="flex flex-col gap-0.5 px-2 py-1.5">
          <span className="truncate text-sm font-medium text-ink">{data?.user.name}</span>
          <span className="truncate text-xs text-ink-muted">{data?.user.email}</span>
        </div>
        <DropdownMenuSeparator />
        <div className="flex items-start gap-2 px-2 py-1.5 text-xs text-ink-muted">
          <span className="mt-1.5 flex">{dot}</span>
          <span>
            {data?.orgName}
            <br />
            {sync?.label}
          </span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/settings">
            <Settings aria-hidden />
            Settings
          </Link>
        </DropdownMenuItem>
        {/* Sign-in arrives in Stage 2. */}
        <DropdownMenuItem disabled>
          <LogOut aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
