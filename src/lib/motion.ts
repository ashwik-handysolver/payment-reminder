import type { Transition, Variants } from 'framer-motion'

/** Mirrors tokens.css. Framer Motion needs numbers, not CSS variables. */
export const DURATION = { fast: 0.15, base: 0.2, slow: 0.25, countUp: 0.7 } as const
export const EASE_OUT = [0.22, 1, 0.36, 1] as const

export const transition: Transition = { duration: DURATION.base, ease: EASE_OUT }

/** Page content: fade in and rise 4px. */
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0, transition },
}

/** Table rows stagger on first load only, capped so long tables never feel slow. */
export const STAGGER_ROWS = 12
export const rowVariants: Variants = {
  initial: { opacity: 0, y: 4 },
  animate: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { ...transition, delay: Math.min(i, STAGGER_ROWS) * 0.02 },
  }),
}
