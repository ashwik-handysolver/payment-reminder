import { Menu, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigation } from 'react-router'

import { Wordmark } from '@/components/shared'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Kbd } from '@/components/ui/kbd'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/cn'
import { useMediaQuery, usePersistentState, usePushback } from '@/lib/hooks'

import { OrgProvider } from '../org/OrgProvider'
import { CommandPalette, useCommandPaletteShortcut } from './CommandPalette'
import { type NavItem, NAV } from './nav'
import { SidebarFooter } from './SidebarFooter'

type SidebarPref = 'auto' | 'expanded' | 'collapsed'
const isPref = (v: unknown): v is SidebarPref =>
  v === 'auto' || v === 'expanded' || v === 'collapsed'

/** Sidebar control colours: paper ink on forest, hover a faint paper wash. */
const SIDEBAR_CONTROL = cn(
  'grid place-items-center rounded-sm text-sidebar-ink-muted',
  'transition-fast transition-colors hover:bg-sidebar-hover hover:text-sidebar-ink',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
)

function NavEntry({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const link = (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        cn(
          'relative flex h-8 items-center gap-3 rounded-sm text-sm',
          'transition-fast transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
          collapsed ? 'justify-center px-0' : 'px-2',
          isActive
            ? // The active marker: 2px violet at the sidebar's edge, violet text, no pill.
              'font-medium text-accent-on-dark before:absolute before:inset-y-1.5 before:-left-3 before:w-0.5 before:rounded-r-full before:bg-accent-on-dark'
            : 'text-sidebar-ink-muted hover:bg-sidebar-hover hover:text-sidebar-ink',
        )
      }
    >
      <item.icon aria-hidden strokeWidth={1.75} className="size-4 shrink-0" />
      {collapsed ? <span className="sr-only">{item.label}</span> : item.label}
    </NavLink>
  )
  return collapsed ? (
    <Tooltip content={item.label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  )
}

/**
 * The 30%: a solid forest sidebar, full height. Collapses to icons below 1280px (or when
 * the user collapses it). Below 768px it becomes a forest top bar with a menu.
 * Focus rings inside switch to the on-dark violet (the paper violet is too dark here).
 */
export function AppShell() {
  return (
    <OrgProvider>
      <Shell />
    </OrgProvider>
  )
}

function Shell() {
  const [paletteOpen, setPaletteOpen] = useState(false)
  useCommandPaletteShortcut(setPaletteOpen)
  // A lazy screen is loading: a thin bar at the top, so a slow chunk never feels frozen.
  const loading = useNavigation().state === 'loading'
  const wide = useMediaQuery('(min-width: 1280px)')
  const [pref, setPref] = usePersistentState<SidebarPref>('shell.sidebar', 'auto', isPref)
  const collapsed = pref === 'auto' ? !wide : pref === 'collapsed'
  const { pathname } = useLocation()
  const current = NAV.flatMap((g) => g.items).find((i) => pathname.startsWith(i.to))
  const pushback = usePushback<HTMLDivElement>()

  return (
    <div
      className={cn(
        'min-h-dvh',
        collapsed
          ? 'md:[--shell-sidebar:var(--sidebar-width-collapsed)]'
          : 'md:[--shell-sidebar:var(--sidebar-width)]',
      )}
    >
      <a
        href="#main"
        className="sr-only z-50 rounded-sm bg-surface px-3 py-2 shadow-md focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      {/* Small screens: top bar */}
      <header className="sticky top-0 z-30 flex h-(--topbar-height) items-center justify-between bg-sidebar px-4 [--focus:var(--accent-on-dark)] md:hidden">
        <Wordmark />
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Search (Ctrl+K)"
            onClick={() => {
              setPaletteOpen(true)
            }}
            className={cn(SIDEBAR_CONTROL, 'size-8 [&_svg]:size-4')}
          >
            <Search aria-hidden />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Open navigation"
              className={cn(SIDEBAR_CONTROL, 'flex h-8 gap-2 px-2 text-sm text-sidebar-ink')}
            >
              <Menu aria-hidden className="size-4" />
              {current?.label}
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              {NAV.flatMap((g) => g.items).map((item) => (
                <DropdownMenuItem key={item.to} asChild>
                  <NavLink to={item.to}>
                    <item.icon aria-hidden />
                    {item.label}
                  </NavLink>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* md+: sidebar */}
      <aside
        aria-label="Main"
        className="fixed inset-y-0 left-0 z-30 hidden w-(--shell-sidebar) flex-col bg-sidebar transition-[width] duration-(--duration-base) ease-out [--focus:var(--accent-on-dark)] md:flex"
      >
        <div className={cn('flex h-16 items-center', collapsed ? 'justify-center' : 'px-5')}>
          <NavLink
            to="/bills"
            className="rounded-xs focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
          >
            <Wordmark collapsed={collapsed} />
          </NavLink>
        </div>
        <div className={cn('px-3', collapsed && 'flex justify-center')}>
          {collapsed ? (
            <Tooltip content="Search  ⌘K" side="right">
              <button
                type="button"
                aria-label="Search pages, customers and bills (⌘K)"
                aria-keyshortcuts="Meta+K Control+K"
                onClick={() => {
                  setPaletteOpen(true)
                }}
                className={cn(SIDEBAR_CONTROL, 'size-8 [&_svg]:size-4')}
              >
                <Search aria-hidden />
              </button>
            </Tooltip>
          ) : (
            <button
              type="button"
              aria-keyshortcuts="Meta+K Control+K"
              onClick={() => {
                setPaletteOpen(true)
              }}
              className={cn(
                SIDEBAR_CONTROL,
                'flex h-8 w-full justify-start gap-3 px-2 text-sm ring-1 ring-sidebar-rule [&_svg]:size-4',
              )}
            >
              <Search aria-hidden />
              <span className="flex-1 text-left">Search</span>
              <Kbd
                aria-hidden
                className="border-sidebar-rule bg-transparent text-sidebar-ink-muted"
              >
                ⌘K
              </Kbd>
            </button>
          )}
        </div>
        <nav className="flex flex-1 flex-col gap-6 px-3 pt-5">
          {NAV.map((g) => (
            // No group labels: the nav's 24px gap separates the groups.
            <div key={g.group} role="group" aria-label={g.group} className="flex flex-col gap-0.5">
              {g.items.map((item) => (
                <NavEntry key={item.to} item={item} collapsed={collapsed} />
              ))}
            </div>
          ))}
        </nav>
        <div className={cn('flex px-3 pb-2', collapsed ? 'justify-center' : 'justify-end')}>
          <Tooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="right">
            <button
              type="button"
              className={cn(SIDEBAR_CONTROL, 'size-8 [&_svg]:size-4')}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              onClick={() => {
                const next = collapsed ? 'expanded' : 'collapsed'
                // Going back to the default for this width resets to automatic.
                setPref((next === 'collapsed') === !wide ? 'auto' : next)
              }}
            >
              {collapsed ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}
            </button>
          </Tooltip>
        </div>
        <div
          className={cn(
            'flex border-t border-sidebar-rule py-3',
            collapsed ? 'justify-center px-2' : 'px-3',
          )}
        >
          <SidebarFooter collapsed={collapsed} />
        </div>
      </aside>

      {loading && (
        <div
          role="progressbar"
          aria-label="Loading page"
          className="anim-progress fixed top-0 right-0 left-0 z-50 h-0.5 origin-left bg-accent md:left-(--shell-sidebar)"
        />
      )}
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <main id="main" tabIndex={-1} className="pl-0 outline-none md:pl-(--shell-sidebar)">
        <div
          ref={pushback}
          // Content starts 56px from the sidebar and takes the width; capped only on very wide screens.
          className="pushback w-full max-w-(--container-wide) px-4 pt-6 pb-24 md:pr-6 md:pl-8 lg:pr-8 lg:pl-10 xl:pr-10 xl:pl-14"
        >
          <Outlet />
        </div>
      </main>
    </div>
  )
}
