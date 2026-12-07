import {
  Mail,
  MessageCircle,
  MoreHorizontal,
  PauseCircle,
  Play,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'

import { Money, OverdueStatus, RelativeDate, Status } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip } from '@/components/ui/tooltip'
import { formatPhone } from '@/lib/format'
import { useNow } from '@/lib/hooks'

import { Group, Rows, Section } from './Section'

/** A labelled specimen row: name on the left, the thing itself on the right. */
function SpecRow({ label, children, note }: { label: string; children: ReactNode; note?: string }) {
  return (
    <div className="grid items-center gap-x-8 gap-y-2 py-4 md:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="flex flex-col">
        <span className="text-sm text-ink">{label}</span>
        {note && <span className="text-xs text-ink-muted">{note}</span>}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

/* ── Buttons ────────────────────────────────────────────────────────── */

export function ButtonSection() {
  const [syncing, setSyncing] = useState(false)
  return (
    <Section
      id="buttons"
      title="Buttons"
      description="One primary action per view. Labels are verb + object: “Pause reminders”, not “Submit”."
    >
      <Group label="Variants">
        <Button variant="primary">Run reminders now</Button>
        <Button variant="secondary">Export</Button>
        <Button variant="subtle">Resume</Button>
        <Button variant="ghost">Cancel</Button>
        <Button variant="danger">Revoke key</Button>
        <Button variant="link">View log</Button>
      </Group>

      <Group label="Sizes and icons">
        <Button size="sm" variant="secondary">
          <PauseCircle aria-hidden /> Pause
        </Button>
        <Button size="md" variant="primary">
          <RefreshCw aria-hidden /> Sync now
        </Button>
        <Button size="lg" variant="primary">
          Continue
        </Button>
        <Tooltip content="More actions">
          <Button size="icon" variant="ghost" aria-label="More actions">
            <MoreHorizontal />
          </Button>
        </Tooltip>
        <Tooltip content="Search">
          <Button size="icon-sm" variant="secondary" aria-label="Search">
            <Search />
          </Button>
        </Tooltip>
      </Group>

      <Group label="Loading: spinner plus the dimmed label, width held">
        <Button
          variant="primary"
          loading={syncing}
          loadingText="Syncing…"
          onClick={() => {
            setSyncing(true)
            window.setTimeout(() => {
              setSyncing(false)
            }, 1800)
          }}
        >
          <RefreshCw aria-hidden /> Sync now
        </Button>
        <Button variant="primary" loading loadingText="Syncing…">
          <RefreshCw aria-hidden /> Sync now
        </Button>
        <Button variant="secondary" loading loadingText="Saving…">
          Save changes
        </Button>
      </Group>

      <Group label="Disabled: 45% opacity, no hover, not-allowed cursor" bodyClassName="block">
        <Rows>
          {(
            [
              ['primary', 'Primary'],
              ['secondary', 'Secondary'],
              ['danger', 'Danger'],
              ['ghost', 'Ghost'],
            ] as const
          ).map(([variant, name]) => {
            const label = {
              primary: 'Run reminders now',
              secondary: 'Export',
              danger: 'Revoke key',
              ghost: 'Cancel',
            }[variant]
            return (
              <SpecRow key={variant} label={name}>
                <Button variant={variant}>{label}</Button>
                <span className="px-2 text-xs text-ink-muted" aria-hidden>
                  →
                </span>
                <Button variant={variant} disabled>
                  {label}
                </Button>
              </SpecRow>
            )
          })}
        </Rows>
      </Group>
    </Section>
  )
}

/* ── Form controls ──────────────────────────────────────────────────── */

export function FormSection() {
  const [optIn, setOptIn] = useState(true)
  return (
    <Section
      id="forms"
      title="Form controls"
      description="36px controls, labels above, help text below. Errors say what to fix, not just that something is wrong."
    >
      <div className="grid gap-x-12 gap-y-12 lg:grid-cols-2">
        <Group label="Fields" bodyClassName="grid gap-6">
          <Field
            label="Display name"
            description="Shown in reminders. Tally’s ledger name stays unchanged."
          >
            <Input defaultValue="Shree Ganesh Traders" />
          </Field>
          <Field
            label="WhatsApp number"
            error="Enter a 10-digit Indian mobile number, e.g. 98765 43210."
          >
            <Input defaultValue="98765 4321" inputMode="tel" />
          </Field>
          <Field label="Reason" optional>
            <Textarea rows={2} placeholder="e.g. Customer promised payment by Friday" />
          </Field>
        </Group>

        <div className="flex flex-col gap-12">
          <Group label="Search, select, segmented" bodyClassName="grid gap-4">
            <Input
              leading={<Search />}
              placeholder="Search party or bill no."
              trailing={<Kbd>/</Kbd>}
              aria-label="Search"
            />
            <Select defaultValue="all">
              <SelectTrigger aria-label="Ageing bucket">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All buckets</SelectItem>
                <SelectItem value="due_today">Due today</SelectItem>
                <SelectItem value="1_9">1–9 days overdue</SelectItem>
                <SelectItem value="10_24">10–24 days overdue</SelectItem>
                <SelectItem value="25">25+ days overdue</SelectItem>
              </SelectContent>
            </Select>
            <Tabs defaultValue="whatsapp">
              <TabsList aria-label="Channel">
                <TabsTrigger value="whatsapp">
                  <MessageCircle aria-hidden /> WhatsApp
                </TabsTrigger>
                <TabsTrigger value="email">
                  <Mail aria-hidden /> Email
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </Group>

          <Group label="Toggles" bodyClassName="grid gap-3">
            <div className="flex items-center gap-3">
              <Switch id="optin" checked={optIn} onCheckedChange={setOptIn} />
              <Label htmlFor="optin">WhatsApp opt-in</Label>
            </div>
            <div className="flex items-center gap-3">
              <Switch id="optin-d" disabled checked />
              <Label htmlFor="optin-d">Approved template (locked)</Label>
            </div>
            <div className="flex items-center gap-3">
              <Checkbox id="cb1" defaultChecked />
              <Label htmlFor="cb1">Send on WhatsApp</Label>
            </div>
            <div className="flex items-center gap-3">
              <Checkbox id="cb2" disabled />
              <Label htmlFor="cb2">Send on email (no address on file)</Label>
            </div>
          </Group>

          <Group label="Disabled and read-only" bodyClassName="grid gap-4">
            <Input disabled value="Synced from Tally" readOnly aria-label="Ledger name" />
            <Select disabled>
              <SelectTrigger aria-label="Stage">
                <SelectValue placeholder="Choose a stage" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Reminder 1</SelectItem>
              </SelectContent>
            </Select>
          </Group>
        </div>
      </div>
    </Section>
  )
}

/* ── Badges ─────────────────────────────────────────────────────────── */

export function BadgeSection() {
  return (
    <Section
      id="badges"
      title="Status"
      description="Dot and text by default: a 6px dot, 13px text in the colour's AA shade, no fill. Only Failed, 25+ days overdue and Missing contact are filled, because only they need action. The normal state is never labelled."
    >
      <Rows>
        <SpecRow label="Days overdue" note="Amber → orange → sienna → oxblood. 25+ fills.">
          <OverdueStatus days={-6} />
          <OverdueStatus days={0} />
          <OverdueStatus days={4} />
          <OverdueStatus days={17} />
          <OverdueStatus days={31} />
        </SpecRow>
        <SpecRow label="Bill status" note="The normal state has no label">
          <Status tone="paused">Paused</Status>
          <Status tone="paused">Paused until 15 Dec</Status>
          <Status tone="missing">Missing contact</Status>
        </SpecRow>
        <SpecRow label="Delivery">
          <Status tone="neutral">Queued</Status>
          <Status tone="info">Sent</Status>
          <Status tone="success">Delivered</Status>
          <Status tone="neutral">Skipped</Status>
          <Status tone="failed">Failed</Status>
        </SpecRow>
        <SpecRow label="Template approval" note="Meta status, mocked">
          <Status tone="neutral">Draft</Status>
          <Status tone="due">Pending</Status>
          <Status tone="success">Approved</Status>
          <Status tone="failed">Rejected</Status>
        </SpecRow>
        <SpecRow
          label="In the ledger"
          note="No badges at all: the track and a 2px edge carry status"
        >
          <span className="flex items-center gap-1 text-note text-ink-muted">
            <PauseCircle aria-hidden className="size-3" strokeWidth={2} />
            Paused until 15 Dec
          </span>
          <span className="text-xs font-medium text-late">R2 in 3d · 7d overdue</span>
        </SpecRow>
      </Rows>
    </Section>
  )
}

/* ── Money, dates, phones ───────────────────────────────────────────── */

export function FormatSection() {
  const now = useNow().getTime()
  const rows = [
    ['Money', <Money key="m" amount={123456} />, 'Paise in lighter ink; tables'],
    ['Money · whole', <Money key="w" amount={4872310.5} whole />, 'Headlines, charts'],
    [
      'Money · compact',
      <Money key="c" amount={4872310.5} compact />,
      'KPI band; full value on hover',
    ],
    ['Money · crore', <Money key="cr" amount={34200000} compact />, '₹1 crore and above'],
    ['Date', <RelativeDate key="d" value="2026-12-07" mode="date" numeric />, 'Bill and due dates'],
    [
      'Date and time',
      <RelativeDate key="dt" value={new Date(now - 3_600_000 * 5)} mode="datetime" numeric />,
      'Logs; always IST',
    ],
    [
      'Relative',
      <RelativeDate key="r" value={new Date(now - 12 * 60_000)} />,
      'Hover or focus for the exact time',
    ],
    [
      'Phone',
      <span key="p" className="figures">
        {formatPhone('+919876543210')}
      </span>,
      'Stored as E.164',
    ],
    [
      'Bill number',
      <span key="b" className="font-mono">
        NKA/25-26/0412
      </span>,
      'Identifiers are the only mono text',
    ],
  ] as const
  return (
    <Section
      id="formatting"
      title="Money, dates and phone numbers"
      description="Indian conventions throughout: lakh and crore grouping, DD Mon YYYY, IST. Figures are Geist Sans with tabular digits."
    >
      <Rows>
        {rows.map(([label, el, note]) => (
          <div
            key={label}
            className="grid grid-cols-[9rem_1fr] items-center gap-4 py-3 sm:grid-cols-[11rem_16rem_1fr]"
          >
            <span className="text-sm text-ink-muted">{label}</span>
            <span className="text-sm text-ink">{el}</span>
            <span className="hidden text-xs text-ink-muted sm:block">{note}</span>
          </div>
        ))}
      </Rows>
    </Section>
  )
}

/* ── Menus ──────────────────────────────────────────────────────────── */

export function MenuSection() {
  return (
    <Section
      id="menus"
      title="Menus and tooltips"
      description="Destructive items sit last, separated, in red with an icon."
    >
      <Group label="Row actions, tooltip, shortcut">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size="sm">
              Actions <MoreHorizontal aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>
              Bill <span className="font-mono normal-case">NKA/25-26/0412</span>
            </DropdownMenuLabel>
            <DropdownMenuItem>
              <PauseCircle /> Pause reminders <DropdownMenuShortcut>P</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Play /> Send next reminder now
            </DropdownMenuItem>
            <DropdownMenuItem disabled>
              <Mail /> Email (no address on file)
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive>
              <Trash2 /> Remove from list
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Tooltip content="Last synced 07 Dec 2026, 9:48 am IST">
          <Button variant="ghost" size="sm">
            Hover or focus me
          </Button>
        </Tooltip>
        <span className="flex items-center gap-1 text-sm text-ink-muted">
          Open command palette <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </span>
      </Group>
    </Section>
  )
}
