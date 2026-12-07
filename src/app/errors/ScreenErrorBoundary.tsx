import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

import { EmptyState, ErrorState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'

/**
 * A screen's boundary inside the shell: the sidebar and palette stay usable and only the
 * content area shows the problem. A failed chunk load (a deploy since the tab was opened)
 * gets a reload; anything else gets a retry.
 */
export function ScreenErrorBoundary() {
  const error = useRouteError()

  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <EmptyState
        title="This page doesn’t exist"
        description="The link may be old, or the page may have moved."
        action={
          <Button asChild variant="secondary" size="sm">
            <Link to="/bills">Go to Outstanding bills</Link>
          </Button>
        }
        className="mt-16"
      />
    )
  }

  const chunk =
    error instanceof Error &&
    /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(
      error.message,
    )

  return (
    <ErrorState
      className="mt-16"
      title={chunk ? 'A newer version is available' : 'This screen hit a problem'}
      description={
        chunk
          ? 'Reload to get the latest version of the app.'
          : 'Reloading usually fixes it. If it keeps happening, let us know what you were doing.'
      }
      onRetry={() => {
        window.location.reload()
      }}
    />
  )
}
