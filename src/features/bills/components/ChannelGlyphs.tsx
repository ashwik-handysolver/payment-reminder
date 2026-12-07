import { Mail } from 'lucide-react'
import type { SVGProps } from 'react'

import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/cn'
import { formatPhone } from '@/lib/format'

import { CHANNEL_NAME, type ChannelState } from '../model/schedule'
import type { Channel, Party } from '../types'

/** A chat bubble with a handset: reads as WhatsApp at 16px without the trademark. */
export function WhatsAppGlyph({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cn('size-4 shrink-0', className)}
      {...props}
    >
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
      <path
        transform="translate(7.4 7.4) scale(0.4)"
        strokeWidth={4}
        d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"
      />
    </svg>
  )
}

function channelDetail(channel: Channel, party: Party): string {
  return channel === 'whatsapp' ? formatPhone(party.phone) : (party.email ?? '')
}

/**
 * WhatsApp and email at 16px, drawn only when something is wrong: a channel that can't be
 * used is struck through in muted ink; one whose last reminder failed turns the failure
 * colour. Working channels are the normal case and draw nothing. Tooltips say why.
 */
export function ChannelGlyphs({
  party,
  channels,
  failed = [],
  className,
}: {
  party: Party
  channels: Record<Channel, ChannelState>
  /** Channels whose latest reminder failed. */
  failed?: readonly Channel[]
  className?: string
}) {
  const order: Channel[] = ['whatsapp', 'email']
  const usable = order.filter((c) => channels[c].available).map((c) => CHANNEL_NAME[c])
  const failing = order.filter((c) => failed.includes(c)).map((c) => CHANNEL_NAME[c])
  const label = [
    usable.length ? `Reminds by ${usable.join(' and ')}` : 'No reminder channel',
    failing.length ? `last ${failing.join(' and ')} reminder failed` : null,
  ]
    .filter(Boolean)
    .join('; ')
  const problems = order.filter((c) => !channels[c].available || failed.includes(c))
  if (problems.length === 0) return null
  return (
    <span role="img" aria-label={label} className={cn('flex items-center gap-2', className)}>
      {problems.map((channel) => {
        const state = channels[channel]
        const isFailed = state.available && failed.includes(channel)
        const Icon = channel === 'whatsapp' ? WhatsAppGlyph : Mail
        return (
          <Tooltip
            key={channel}
            content={
              !state.available ? (
                state.reason
              ) : (
                <span>
                  {CHANNEL_NAME[channel]} ·{' '}
                  <span className="figures">{channelDetail(channel, party)}</span>
                  {isFailed && <span className="block opacity-70">Last reminder failed</span>}
                </span>
              )
            }
          >
            <span
              className={cn(
                'relative grid size-6 cursor-default place-items-center rounded-xs',
                !state.available ? 'text-ink-muted' : 'text-failed',
              )}
            >
              <Icon className="size-4" strokeWidth={1.75} />
              {!state.available && (
                <span
                  aria-hidden
                  className="absolute top-1/2 left-1/2 h-px w-5 -translate-1/2 -rotate-45 bg-current"
                />
              )}
            </span>
          </Tooltip>
        )
      })}
    </span>
  )
}
