'use client'

import { useTransition } from 'react'
import { cn } from '@/lib/utils'
import { updateJobStatusAction } from '@/lib/actions/jobs.actions'
import type { JobStatus } from '@/types'

interface JobStatusSelectProps {
  jobId: string
  status: JobStatus
  pendingWarning?: boolean
}

const STATUS_LABELS: Record<JobStatus, string> = {
  received: 'Received',
  in_progress: 'In Progress',
  billed: 'Billed',
  closed: 'Closed',
  cancelled: 'Cancelled',
}

const STATUSES: JobStatus[] = ['received', 'in_progress', 'billed', 'closed', 'cancelled']

export function JobStatusSelect({ jobId, status, pendingWarning }: JobStatusSelectProps) {
  const [isPending, startTransition] = useTransition()
  const boundAction = updateJobStatusAction.bind(null, jobId)

  function handleChange(newStatus: string) {
    if (newStatus === 'closed' && pendingWarning) {
      if (!confirm('This job still has a pending balance. Close it anyway?')) return
    }
    const formData = new FormData()
    formData.set('status', newStatus)
    startTransition(() => {
      boundAction(null, formData)
    })
  }

  return (
    <select
      value={status}
      disabled={isPending}
      onChange={(e) => handleChange(e.target.value)}
      className={cn(
        'h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none',
        'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
        'disabled:opacity-50'
      )}
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>{STATUS_LABELS[s]}</option>
      ))}
    </select>
  )
}
