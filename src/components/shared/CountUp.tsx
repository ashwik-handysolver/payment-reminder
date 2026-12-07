import { useCountUp } from '@/lib/hooks'

interface CountUpProps {
  value: number
  format: (n: number) => string
  className?: string
}

/** Animated figure. Screen readers get the final value only, never the intermediate frames. */
export function CountUp({ value, format, className }: CountUpProps) {
  const current = useCountUp(value)
  return (
    <span className={className}>
      <span aria-hidden>{format(current)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  )
}
