import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'

import { PageHeader, Wordmark } from '@/components/shared'
import type { AgeingBucket } from '@/lib/ageing'
import { cn } from '@/lib/cn'
import { usePushback } from '@/lib/hooks'
import { pageVariants } from '@/lib/motion'

import {
  OverlaySection,
  StatesSection,
  SummarySection,
  ToastSection,
} from '../components/Composites'
import { DepthSection } from '../components/Depth'
import { ColourSection, MotionSection, SpaceSection, TypeSection } from '../components/Foundations'
import {
  BadgeSection,
  ButtonSection,
  FormatSection,
  FormSection,
  MenuSection,
} from '../components/Primitives'
import { TableSection } from '../components/TableDemo'

const TOC = [
  {
    group: 'Foundations',
    items: [
      ['colour', 'Colour'],
      ['type', 'Typography'],
      ['space', 'Spacing and elevation'],
      ['depth', 'Depth'],
      ['motion', 'Motion'],
    ],
  },
  {
    group: 'Components',
    items: [
      ['buttons', 'Buttons'],
      ['forms', 'Form controls'],
      ['badges', 'Status'],
      ['formatting', 'Money and dates'],
      ['menus', 'Menus and tooltips'],
      ['summary', 'KPI band and ageing'],
      ['table', 'Bills ledger'],
      ['states', 'Empty and error'],
      ['overlays', 'Sheet and dialogs'],
      ['toasts', 'Toasts'],
    ],
  },
] as const

function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState<string>(ids[0] ?? '')
  useEffect(() => {
    // The active section is the last one whose top has passed the reading line.
    const READING_LINE = 120
    let frame = 0
    const update = () => {
      frame = 0
      let current = ids[0] ?? ''
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= READING_LINE) current = id
      }
      const atBottom = window.innerHeight + window.scrollY >= document.body.scrollHeight - 2
      setActive(atBottom ? (ids[ids.length - 1] ?? current) : current)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('hashchange', onScroll)
    onScroll()
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('hashchange', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [ids])
  return active
}

const ALL_IDS = TOC.flatMap((g) => g.items.map(([id]) => id))

export function Component() {
  const active = useActiveSection(ALL_IDS)
  const pushback = usePushback<HTMLDivElement>()
  // The ageing bar in the summary section filters the data table below it.
  const [bucket, setBucket] = useState<AgeingBucket | null>(null)

  useEffect(() => {
    document.title = 'Design system · Payment Reminders'
  }, [])

  return (
    <div className="min-h-dvh bg-canvas">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-sm focus:bg-surface focus:px-3 focus:py-2 focus:shadow-md"
      >
        Skip to content
      </a>

      {/* Sidebar: the forest 30%, anchored to the viewport edge, full height. */}
      <nav
        aria-label="Design system sections"
        className="fixed inset-y-0 left-0 z-30 hidden w-(--sidebar-width) flex-col overflow-y-auto bg-sidebar [--focus:var(--accent-on-dark)] lg:flex"
      >
        <div className="flex h-16 shrink-0 items-center gap-2.5 px-6">
          <Wordmark />
        </div>
        <div className="flex flex-col gap-8 px-3 pt-6 pb-10">
          {TOC.map((group) => (
            <div key={group.group} className="flex flex-col gap-0.5">
              <span className="mb-2 px-3 text-micro text-sidebar-ink-muted uppercase">
                {group.group}
              </span>
              {group.items.map(([id, label]) => (
                <a
                  key={id}
                  href={`#${id}`}
                  aria-current={active === id ? 'location' : undefined}
                  className={cn(
                    'transition-fast relative rounded-xs px-3 py-1.5 text-sm transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                    active === id
                      ? 'font-medium text-accent-on-dark before:absolute before:inset-y-2 before:-left-3 before:w-0.5 before:rounded-r-full before:bg-accent-on-dark'
                      : 'text-sidebar-ink-muted hover:bg-sidebar-hover hover:text-sidebar-ink',
                  )}
                >
                  {label}
                </a>
              ))}
            </div>
          ))}
        </div>
      </nav>

      <motion.main
        id="main"
        variants={pageVariants}
        initial="initial"
        animate="animate"
        className="min-w-0 lg:pl-(--sidebar-width)"
      >
        <div ref={pushback} className="pushback">
          <div className="mx-auto max-w-content px-6 pt-16 pb-16 md:px-10 lg:px-12 lg:pt-24">
            <PageHeader
              className="pb-0"
              eyebrow="Internal · not linked in the app"
              title="Design system"
              description="Tokens and components for Payment Reminders. Each component is shown with its loading, empty, error and disabled states."
            />
          </div>
          <ColourSection />
          <TypeSection />
          <SpaceSection />
          <DepthSection />
          <MotionSection />
          <ButtonSection />
          <FormSection />
          <BadgeSection />
          <FormatSection />
          <MenuSection />
          <SummarySection bucket={bucket} onBucketChange={setBucket} />
          <TableSection bucket={bucket} />
          <StatesSection />
          <OverlaySection />
          <ToastSection />
        </div>
      </motion.main>
    </div>
  )
}
