import { Hammer } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'

import { EmptyState } from './EmptyState'
import { PageHeader } from './PageHeader'

/** Placeholder for screens later stages build. Keeps the navigation honest. */
export function ComingSoon({
  title,
  description,
  stage,
}: {
  title: string
  /** One line on what the screen will do. */
  description?: string
  /** e.g. "Stage 4". */
  stage: string
}) {
  useEffect(() => {
    document.title = `${title} · Payment Reminders`
  }, [title])
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState
        icon={Hammer}
        title="Not built yet"
        description={`This screen arrives in ${stage}. Outstanding bills is ready to use now.`}
        action={
          <Button asChild variant="secondary" size="sm">
            <Link to="/bills">Go to Outstanding bills</Link>
          </Button>
        }
        className="border-t border-border"
      />
    </>
  )
}
