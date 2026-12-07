import { AlertCircle } from 'lucide-react'
import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'

import { cn } from '@/lib/cn'

import { Label } from './label'

interface FieldProps {
  label: ReactNode
  /** Help text shown under the control. */
  description?: ReactNode
  error?: string | undefined
  optional?: boolean
  className?: string
  /** A single form control; it receives id, aria-invalid and aria-describedby. */
  children: ReactElement<{
    id?: string
    'aria-invalid'?: boolean
    'aria-describedby'?: string
  }>
}

/** Label + control + description + error, wired for screen readers. */
export function Field({ label, description, error, optional, className, children }: FieldProps) {
  const id = useId()
  const descId = description ? `${id}-desc` : undefined
  const errId = error ? `${id}-err` : undefined
  const describedBy = [descId, errId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={id} className="flex items-baseline gap-1.5">
        {label}
        {optional && <span className="text-xs font-normal text-ink-muted">Optional</span>}
      </Label>
      {isValidElement(children)
        ? cloneElement(children, {
            id,
            'aria-invalid': error ? true : undefined,
            'aria-describedby': describedBy,
          })
        : children}
      {description && !error && (
        <p id={descId} className="text-xs text-ink-muted">
          {description}
        </p>
      )}
      {error && (
        <p id={errId} role="alert" className="flex items-center gap-1 text-xs text-danger">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  )
}
