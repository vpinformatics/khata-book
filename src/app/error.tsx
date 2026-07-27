'use client'

import { useEffect } from 'react'
import Link from 'next/link'

interface ErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function GlobalError({ error, reset }: ErrorProps) {
  useEffect(() => {
    // Log to browser console — server-side logging already happened at the throw site
    console.error('[GlobalError boundary]', error)
  }, [error])

  return (
    <html>
      <body className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="max-w-md w-full rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center space-y-4">
          <div className="text-4xl">⚠️</div>
          <h1 className="text-lg font-semibold text-destructive">Something went wrong</h1>
          <p className="text-sm text-muted-foreground">
            An unexpected error occurred. The error has been logged.
          </p>
          {error.digest && (
            <p className="text-xs font-mono bg-muted rounded px-3 py-1.5 inline-block">
              Ref: {error.digest}
            </p>
          )}
          <div className="flex justify-center gap-3 pt-2">
            <button
              onClick={reset}
              className="text-sm px-4 py-2 rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Try again
            </button>
            <Link
              href="/"
              className="text-sm px-4 py-2 rounded-lg border border-input hover:bg-muted"
            >
              Go to dashboard
            </Link>
          </div>
        </div>
      </body>
    </html>
  )
}
