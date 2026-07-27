'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { deleteBillAction } from '@/lib/actions/bills.actions'

interface DeleteBillButtonProps {
  id: string
  billNo: string
  redirectTo?: string
}

export function DeleteBillButton({ id, billNo, redirectTo }: DeleteBillButtonProps) {
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function handleDelete() {
    if (!confirm(`Delete bill ${billNo}? This cannot be undone.`)) return
    startTransition(async () => {
      await deleteBillAction(id)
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
