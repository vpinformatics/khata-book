'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { deleteJobBillAction } from '@/lib/actions/job-bills.actions'

interface DeleteJobBillButtonProps {
  jobId: string
  billId: string
  billNo: string
  redirectTo?: string
}

export function DeleteJobBillButton({ jobId, billId, billNo, redirectTo }: DeleteJobBillButtonProps) {
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function handleDelete() {
    if (!confirm(`Delete bill ${billNo}? This will unbill its items, remove the linked day-book entry, and reverse the firm's turnover. This cannot be undone.`)) return
    startTransition(async () => {
      await deleteJobBillAction(jobId, billId)
      if (redirectTo) router.push(redirectTo)
    })
  }

  return (
    <button
      onClick={handleDelete}
      disabled={isPending}
      title={`Delete ${billNo}`}
      className="text-muted-foreground hover:text-destructive disabled:opacity-40 transition-colors"
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  )
}
