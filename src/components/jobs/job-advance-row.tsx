'use client'

import { useActionState, useEffect, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { AlertCircle, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { paisaToRupees } from '@/types'
import type { JobAdvance } from '@/types'
import type { JobAdvanceActionState } from '@/lib/actions/job-advances.actions'

interface JobAdvanceRowProps {
  advance: JobAdvance
  updateAction: (prev: JobAdvanceActionState, formData: FormData) => Promise<JobAdvanceActionState>
}

const MODE_LABELS: Record<string, string> = { upi: 'UPI', cash: 'Cash', cheque: 'Cheque', online: 'Online' }

const selectClass = 'flex h-8 w-32 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

function SaveButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={cn(buttonVariants({ size: 'sm' }))}>
      {pending ? 'Saving…' : 'Save'}
    </button>
  )
}

export function JobAdvanceRow({ advance, updateAction }: JobAdvanceRowProps) {
  const [editing, setEditing] = useState(false)
  const [state, formAction] = useActionState(updateAction, null)
  const [mode, setMode] = useState(advance.transaction_mode ?? '')
  const [details, setDetails] = useState(advance.transaction_details ?? '')
  const [comments, setComments] = useState(advance.comments ?? '')

  useEffect(() => {
    if (state && !state.errors) setEditing(false)
  }, [state])

  const dateStr = new Date(advance.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

  function startEditing() {
    setMode(advance.transaction_mode ?? '')
    setDetails(advance.transaction_details ?? '')
    setComments(advance.comments ?? '')
    setEditing(true)
  }

  if (editing) {
    return (
      <form action={formAction} className="flex flex-wrap items-end gap-3 px-3 py-2 bg-muted/20">
        <div>
          <p className="text-xs text-muted-foreground">{dateStr}</p>
          <p className="font-amount text-sm">{paisaToRupees(advance.amount_paise)}</p>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Transaction Mode</Label>
          <select name="transaction_mode" value={mode} onChange={(e) => setMode(e.target.value)} className={selectClass}>
            <option value="">— Not specified —</option>
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
            <option value="cheque">Cheque</option>
            <option value="online">Online</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Reference / Details</Label>
          <Input name="transaction_details" value={details} onChange={(e) => setDetails(e.target.value)} className="h-8 w-48 text-sm" />
        </div>
        <div className="space-y-1 flex-1 min-w-48">
          <Label className="text-xs">Comments</Label>
          <Input name="comments" value={comments} onChange={(e) => setComments(e.target.value)} className="h-8 text-sm" />
        </div>
        <SaveButton />
        <button type="button" onClick={() => setEditing(false)} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
          Cancel
        </button>
        {state?.message && (
          <span className="flex items-center gap-1 text-xs text-destructive">
            <AlertCircle className="h-3.5 w-3.5" /> {state.message}
          </span>
        )}
      </form>
    )
  }

  return (
    <div className="flex items-center justify-between px-3 py-2 text-sm">
      <div>
        <span className="text-muted-foreground">{dateStr}</span>
        {advance.transaction_mode && (
          <span className="text-muted-foreground"> · {MODE_LABELS[advance.transaction_mode]}</span>
        )}
        {advance.transaction_details && (
          <span className="text-muted-foreground"> · {advance.transaction_details}</span>
        )}
        {advance.comments && <p className="text-xs text-muted-foreground italic">{advance.comments}</p>}
      </div>
      <div className="flex items-center gap-2">
        <span className="font-amount">{paisaToRupees(advance.amount_paise)}</span>
        <button onClick={startEditing} title="Edit advance details" className="text-muted-foreground hover:text-foreground transition-colors">
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
