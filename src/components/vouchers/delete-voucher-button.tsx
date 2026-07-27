'use client'

import { useTransition } from 'react'
import { Trash2 } from 'lucide-react'
import { deleteVoucherAction } from '@/lib/actions/vouchers.actions'

interface DeleteVoucherButtonProps {
  id: string
  voucherNo: string
}

export function DeleteVoucherButton({ id, voucherNo }: DeleteVoucherButtonProps) {
  const [isPending, startTransition] = useTransition()

  function handleDelete() {
    if (!confirm(`Delete voucher ${voucherNo}? This will recalculate subsequent balances and cannot be undone.`)) return
    startTransition(async () => {
      await deleteVoucherAction(id)
    })
  }

  return (
    <button
      onClick={handleDelete}
      disabled={isPending}
      title={`Delete ${voucherNo}`}
      className="text-muted-foreground hover:text-destructive disabled:opacity-40 transition-colors"
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  )
}
