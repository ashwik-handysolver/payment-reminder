import {
  BellRing,
  LayoutDashboard,
  type LucideIcon,
  MessageSquareText,
  Receipt,
  RefreshCw,
  Settings,
  Users,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

export const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Collections',
    items: [
      { to: '/overview', label: 'Overview', icon: LayoutDashboard },
      { to: '/bills', label: 'Bills', icon: Receipt },
      { to: '/customers', label: 'Customers', icon: Users },
    ],
  },
  {
    group: 'Messaging',
    items: [
      { to: '/reminders', label: 'Reminders', icon: BellRing },
      { to: '/templates', label: 'Templates', icon: MessageSquareText },
    ],
  },
  {
    group: 'Setup',
    items: [
      { to: '/sync', label: 'Tally sync', icon: RefreshCw },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
]
