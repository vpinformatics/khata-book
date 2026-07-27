'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle, RotateCcw, Home } from 'lucide-react'

interface ErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function DashboardError({ error, reset }: ErrorProps) {
  useEffect(() => {
    console.error('[DashboardError boundary]', error)
  }, [error])

  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-md w-full rounded-xl border border-destructive/30 bg-destructive/5 p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
            <AlertTriangle className="h-5 w-5 text-destructive" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-destructive">Page Error</h2>
            <p className="text-xs text-muted-foreground">This page encountered an error</p>
          </div>
        </div>

        <div className="rounded-lg bg-muted/60 border px-4 py-3 space-y-1">
          <p className="text-xs font-medium text-foreground">{error.name}</p>
          <p className="text-xs text-muted-foreground break-words">{error.message}</p>
        </div>

        {error.digest && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Error reference (check logs):</span>
            <code className="font-mono bg-muted rounded px-2 py-0.5">{error.digest}</code>
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            onClick={reset}
            className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try again
          </button>
          <Link
            href="/"
            className="flex items-center gap-1.5 text-sm px-4 py-2 rounded-lg border border-input hover:bg-muted"
          >
            <Home className="h-3.5 w-3.5" />
            Dashboard
          </Link>
          <Link
            href="/admin/logs"
            className="text-xs text-muted-foreground hover:underline ml-auto"
          >
            View logs →
          </Link>
        </div>
      </div>
    </div>
  )
}
