'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { AlertCircle, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createJobAdvanceAction } from '@/lib/actions/job-advances.actions'

interface JobAdvanceFormProps {
  jobId: string
  firmId: string
  partyId: string
}

const selectClass = 'flex h-8 w-40 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={cn(buttonVariants({ size: 'sm', variant: 'outline' }))}>
      {pending ? 'Saving…' : 'Record Advance'}
    </button>
  )
}

export function JobAdvanceForm({ jobId, firmId, partyId }: JobAdvanceFormProps) {
  const boundAction = createJobAdvanceAction.bind(null, jobId, firmId, partyId)
  const [state, formAction] = useActionState(boundAction, null)
  const [open, setOpen] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const today = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    if (state && !state.errors) {
      formRef.current?.reset()
      setOpen(false)
    }
  }, [state])

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'gap-1.5')}>
        <Plus className="h-3.5 w-3.5" /> Record Advance
      </button>
    )
  }

  return (
    <form ref={formRef} action={formAction} className="flex flex-wrap items-end gap-3 rounded-lg border p-3 bg-muted/20">
      <div className="space-y-1">
        <Label htmlFor={`advance-amount-${jobId}`} className="text-xs">Amount (₹)</Label>
        <Input id={`advance-amount-${jobId}`} name="amount_rupees" type="number" step="0.01" min="0.01" autoFocus className="h-8 w-32 text-sm font-amount" />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`advance-date-${jobId}`} className="text-xs">Date</Label>
        <Input id={`advance-date-${jobId}`} name="date" type="date" defaultValue={today} className="h-8 w-40 text-sm" />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`advance-mode-${jobId}`} className="text-xs">Transaction Mode</Label>
        <select id={`advance-mode-${jobId}`} name="transaction_mode" defaultValue="" className={selectClass}>
          <option value="">— Not specified —</option>
          <option value="upi">UPI</option>
          <option value="cash">Cash</option>
          <option value="cheque">Cheque</option>
          <option value="online">Online</option>
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor={`advance-details-${jobId}`} className="text-xs">Reference / Details</Label>
        <Input id={`advance-details-${jobId}`} name="transaction_details" placeholder="e.g. UPI ref / cheque no." className="h-8 w-48 text-sm" />
      </div>
      <div className="space-y-1 flex-1 min-w-48">
        <Label htmlFor={`advance-comments-${jobId}`} className="text-xs">Comments</Label>
        <Input id={`advance-comments-${jobId}`} name="comments" className="h-8 text-sm" />
      </div>
      <SubmitButton />
      <button type="button" onClick={() => setOpen(false)} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
        Cancel
      </button>
      {state?.errors && (
        <span className="flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="h-3.5 w-3.5" /> Could not save. Check the amount.
        </span>
      )}
    </form>
  )
}
