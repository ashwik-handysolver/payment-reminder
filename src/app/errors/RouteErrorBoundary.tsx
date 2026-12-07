import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

import { ErrorState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'

/** Route-level boundary: one broken screen never takes down the shell. */
export function RouteErrorBoundary() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404

  if (notFound) {
    return (
      <main className="grid min-h-dvh place-items-center bg-canvas p-6">
        <div className="flex max-w-sm flex-col items-center gap-4 text-center">
          <p className="figures text-sm text-ink-muted">404</p>
          <h1 className="display text-4xl text-ink">This page doesn’t exist</h1>
          <p className="text-base text-ink-muted">
            The link may be old, or the page may have moved.
          </p>
          <Button asChild variant="primary">
            <Link to="/">Go to overview</Link>
          </Button>
        </div>
      </main>
    )
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-canvas p-6">
      <ErrorState
        title="This screen hit a problem"
        description="Reloading usually fixes it. If it keeps happening, let us know what you were doing."
        onRetry={() => {
          window.location.reload()
        }}
      />
    </main>
  )
}
