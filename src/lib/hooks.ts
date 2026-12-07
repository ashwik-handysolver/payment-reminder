import { animate, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { DURATION, EASE_OUT } from './motion'

/** Re-renders on an interval so relative times stay fresh ("12 min ago"). */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date())
    }, intervalMs)
    return () => {
      window.clearInterval(id)
    }
  }, [intervalMs])
  return now
}

/**
 * Animates from the previous value to `target`. The first mount counts up from 0.
 * Reduced motion: jumps straight to the value.
 */
export function useCountUp(target: number, duration: number = DURATION.countUp): number {
  const reduce = useReducedMotion() ?? false
  const [value, setValue] = useState(reduce ? target : 0)
  const from = useRef(reduce ? target : 0)

  useEffect(() => {
    if (reduce) {
      from.current = target
      return
    }
    const controls = animate(from.current, target, {
      duration,
      ease: EASE_OUT,
      onUpdate: (v) => {
        setValue(v)
      },
    })
    from.current = target
    return () => {
      controls.stop()
    }
  }, [target, duration, reduce])

  return reduce ? target : value
}

/** useState backed by localStorage. Falls back to the initial value if storage is unavailable or stale. */
export function usePersistentState<T>(key: string, initial: T, isValid: (v: unknown) => v is T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key)
      const parsed: unknown = raw === null ? null : JSON.parse(raw)
      return isValid(parsed) ? parsed : initial
    } catch {
      return initial
    }
  })
  const set = useCallback(
    (next: T) => {
      setValue(next)
      try {
        window.localStorage.setItem(key, JSON.stringify(next))
      } catch {
        // Private mode or quota: the choice just won't persist.
      }
    },
    [key],
  )
  return [value, set] as const
}

/** Live match for a CSS media query. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', cb)
      return () => {
        mql.removeEventListener('change', cb)
      }
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}

/**
 * For the sheet push-back: keeps `--pushback-origin` on the element at the viewport's
 * vertical centre, so the page recedes around what the user is looking at.
 */
export function usePushback<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let frame = 0
    const update = () => {
      frame = 0
      const y = window.innerHeight / 2 - el.getBoundingClientRect().top
      el.style.setProperty('--pushback-origin', `${String(Math.round(y))}px`)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])
  return ref
}
