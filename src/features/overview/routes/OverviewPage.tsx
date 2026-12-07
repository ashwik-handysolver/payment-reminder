import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { type ReactNode, useEffect, useMemo } from 'react'
import { Link } from 'react-router'

import {
  AgeingBar,
  Avatar,
  type AgeingSegment,
  ErrorState,
  Kpi,
  KpiBand,
  PageHeader,
  RelativeDate,
  Status,
} from '@/components/shared'
import { Skeleton } from '@/components/ui/skeleton'
import { attentionParties, buildBillViews, summarize, useLedger } from '@/features/bills'
import { useReminderLog } from '@/features/reminders'
import { AGEING_BUCKETS, AGEING_LABEL, AGEING_TONE, type AgeingBucket } from '@/lib/ageing'
import { addDays, formatDayMonth, formatINR, formatINRCompact, todayInOrg } from '@/lib/format'
import { pageVariants } from '@/lib/motion'

import { ActivityChart } from '../components/ActivityChart'

const pct = (n: number, d: number) => (d === 0 ? '—' : `${String(Math.round((n / d) * 100))}%`)

function Panel({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4 border-b border-border pb-2">
        <h2 className="display text-xl text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

const more = (to: string, label: string) => (
  <Link
    to={to}
    className="flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink"
  >
    {label}
    <ArrowRight aria-hidden className="size-3" />
  </Link>
)

/** Overview: where collections stand, what the engine did this week, what's next. */
export function Component() {
  const ledger = useLedger()
  const log = useReminderLog()
  const today = todayInOrg()
  useEffect(() => {
    document.title = 'Overview · Payment Reminders'
  }, [])

  const views = useMemo(
    () => (ledger.data ? buildBillViews(ledger.data, today) : []),
    [ledger.data, today],
  )
  const summary = useMemo(() => summarize(views), [views])
  const attention = useMemo(() => attentionParties(views), [views])

  const week = useMemo(() => {
    const since = addDays(today, -7)
    const recent = (log.data ?? []).filter((e) => e.at >= since && e.status !== 'skipped')
    const delivered = recent.filter((e) => e.status === 'delivered').length
    const failed = recent.filter((e) => e.status === 'failed')
    return { sent: recent.length, delivered, failed }
  }, [log.data, today])

  // Reminders the engine will send in the next 7 days (active bills only).
  const upcoming = useMemo(() => {
    const end = addDays(today, 7)
    return views
      .filter((v) => !v.pause && !v.missingContact)
      .flatMap((v) =>
        v.track.nodes
          .filter((n) => n.state === 'upcoming' && n.date >= today && n.date <= end)
          .map((n) => ({ v, n })),
      )
      .sort((a, b) => a.n.date.localeCompare(b.n.date))
  }, [views, today])

  const loading = ledger.isPending
  const segments: AgeingSegment<AgeingBucket>[] = AGEING_BUCKETS.map((id) => ({
    id,
    label: AGEING_LABEL[id],
    amount: summary.buckets[id].amount,
    count: summary.buckets[id].count,
    tone: AGEING_TONE[id],
  }))

  if (ledger.isError) {
    return (
      <>
        <PageHeader title="Overview" />
        <ErrorState
          title="Tally not reachable"
          onRetry={() => {
            void ledger.refetch()
          }}
        />
      </>
    )
  }

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate">
      <PageHeader
        title="Overview"
        meta={
          <span>
            Synced from Tally <RelativeDate value={ledger.data?.syncedAt} fallback="…" />
          </span>
        }
      />

      <KpiBand label="Collections at a glance" plain>
        <Kpi
          label="Outstanding"
          loading={loading}
          value={formatINRCompact(summary.total)}
          meta={`${summary.billCount.toLocaleString('en-IN')} bills · ${summary.partyCount.toLocaleString('en-IN')} parties`}
        />
        <Kpi
          label="Overdue"
          tone="overdue"
          loading={loading}
          value={formatINRCompact(summary.overdue.amount)}
          meta={`${pct(summary.overdue.amount, summary.total)} of outstanding`}
        />
        <Kpi
          label="Reminders this week"
          loading={log.isPending}
          value={week.sent.toLocaleString('en-IN')}
          meta={`${pct(week.delivered, week.sent)} delivered · ${String(week.failed.length)} failed`}
        />
        <Kpi
          label="Needs attention"
          tone="critical"
          loading={loading}
          value={attention.ids.size.toLocaleString('en-IN')}
          meta={`${String(attention.call)} need a call · ${String(attention.noContact)} no contact`}
        />
      </KpiBand>

      <section aria-label="Reminder activity" className="mt-8">
        <h2 className="micro-label mb-3">Reminders, last 14 days</h2>
        {log.isPending ? (
          <Skeleton className="h-36 w-full" />
        ) : (
          <ActivityChart entries={log.data ?? []} today={today} />
        )}
      </section>

      <section aria-label="Ageing" className="mt-8">
        <h2 className="micro-label mb-2">Ageing</h2>
        <AgeingBar
          segments={segments}
          loading={loading}
          label="Outstanding by age"
          selected={null}
          onSelectedChange={() => undefined}
        />
      </section>

      <div className="mt-8 grid gap-10 xl:grid-cols-2">
        <Panel title="Going out this week" action={more('/bills', 'All bills')}>
          {loading ? (
            <Skeleton className="h-40 w-full" />
          ) : upcoming.length === 0 ? (
            <p className="text-sm text-ink-muted">No reminders are due in the next 7 days.</p>
          ) : (
            <ul className="flex flex-col">
              {upcoming.slice(0, 8).map(({ v, n }) => (
                <li key={`${v.bill.id}:${String(n.stage)}`}>
                  <Link
                    to={`/bills?bill=${encodeURIComponent(v.bill.id)}`}
                    className="grid grid-cols-[4rem_2rem_1fr_auto] items-baseline gap-3 rounded-xs px-1 py-1.5 text-sm hover:bg-hover"
                  >
                    <span className="figures text-xs text-ink-muted">
                      {n.date === today ? 'Today' : formatDayMonth(n.date)}
                    </span>
                    <span className="text-ink-muted">R{n.stage}</span>
                    <span className="flex min-w-0 items-center gap-2 text-ink">
                      <Avatar name={v.party.name} className="size-6" />
                      <span className="truncate">{v.party.name}</span>
                    </span>
                    <span className="figures text-ink">
                      {formatINR(v.bill.amount, { whole: true })}
                    </span>
                  </Link>
                </li>
              ))}
              {upcoming.length > 8 && (
                <li className="px-1 pt-1 text-xs text-ink-muted">and {upcoming.length - 8} more</li>
              )}
            </ul>
          )}
        </Panel>

        <Panel title="Failed this week" action={more('/reminders', 'Reminder log')}>
          {log.isPending ? (
            <Skeleton className="h-40 w-full" />
          ) : week.failed.length === 0 ? (
            <p className="text-sm text-ink-muted">
              Every reminder this week was delivered or is on its way.
            </p>
          ) : (
            <ul className="flex flex-col">
              {week.failed.slice(0, 8).map((e) => (
                <li key={e.id}>
                  <Link
                    to={`/reminders?reminder=${encodeURIComponent(e.id)}`}
                    className="grid grid-cols-[4rem_1fr_auto] items-baseline gap-3 rounded-xs px-1 py-1.5 text-sm hover:bg-hover"
                  >
                    <span className="figures text-xs text-ink-muted">{formatDayMonth(e.at)}</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-ink">
                        <Avatar name={e.party} className="size-6" />
                        <span className="truncate">{e.party}</span>
                      </span>
                      <span className="block truncate text-xs text-ink-muted">
                        {e.failureReason}
                      </span>
                    </span>
                    <Status tone="failed">R{e.stage}</Status>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </motion.div>
  )
}
