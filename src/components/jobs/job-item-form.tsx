'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { AlertCircle, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useItemAmount } from './use-item-amount'
import type { JobActionState } from '@/lib/actions/jobs.actions'

interface JobItemFormProps {
  jobId: string
  existingUnits: string[]
  action: (prev: JobActionState, formData: FormData) => Promise<JobActionState>
}

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null
  return (
    <p className="flex items-center gap-1.5 text-xs text-destructive mt-1">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      {errors[0]}
    </p>
  )
}

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={cn(buttonVariants({ size: 'sm' }), 'gap-1.5')}>
      <Plus className="h-3.5 w-3.5" /> {pending ? 'Adding…' : 'Add Item'}
    </button>
  )
}

export function JobItemForm({ jobId, existingUnits, action }: JobItemFormProps) {
  const [state, formAction] = useActionState(action, null)
  const formRef = useRef<HTMLFormElement>(null)
  const [open, setOpen] = useState(false)
  const errors = state?.errors ?? {}
  const { quantity, setQuantity, rate, setRate, amount, setAmount, reset } = useItemAmount('1', '', '')

  useEffect(() => {
    if (state && !state.errors) {
      formRef.current?.reset()
      reset('1', '', '')
      setOpen(false)
    }
  }, [state]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'gap-1.5')}>
        <Plus className="h-3.5 w-3.5" /> Add Item
      </button>
    )
  }

  return (
    <form ref={formRef} action={formAction} className="grid grid-cols-2 md:grid-cols-6 gap-3 items-start rounded-lg border p-3 bg-muted/20">
      <div className="col-span-2 space-y-1">
        <Label htmlFor={`item-${jobId}`} className="text-xs">Item</Label>
        <Input id={`item-${jobId}`} name="item" placeholder="e.g. Pump seal replacement" className="h-8 text-sm" autoFocus />
        <FieldError errors={errors.item} />
      </div>

      <div className="space-y-1">
        <Label htmlFor={`unit-${jobId}`} className="text-xs">Unit</Label>
        <Input
          id={`unit-${jobId}`}
          name="unit_label"
          list={`unit-suggestions-${jobId}`}
          placeholder="e.g. hrs, inch PVC"
          className="h-8 text-sm"
        />
        <datalist id={`unit-suggestions-${jobId}`}>
          {existingUnits.map((u) => <option key={u} value={u} />)}
        </datalist>
      </div>

      <div className="space-y-1">
        <Label htmlFor={`qty-${jobId}`} className="text-xs">Qty</Label>
        <Input
          id={`qty-${jobId}`}
          name="quantity"
          type="number"
          step="0.01"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className="h-8 text-sm font-amount"
        />
        <FieldError errors={errors.quantity} />
      </div>

      <div className="space-y-1">
        <Label htmlFor={`rate-${jobId}`} className="text-xs">Rate (₹)</Label>
        <Input
          id={`rate-${jobId}`}
          name="rate_rupees"
          type="number"
          step="0.01"
          min="0"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
          className="h-8 text-sm font-amount"
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor={`amount-${jobId}`} className="text-xs">
          Amount (₹) <span className="text-destructive">*</span>
        </Label>
        <Input
          id={`amount-${jobId}`}
          name="amount_rupees"
          type="number"
          step="0.01"
          min="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="h-8 text-sm font-amount"
        />
        <FieldError errors={errors.amount_paise} />
      </div>

      <div className="col-span-2 md:col-span-6 flex items-center gap-2 pt-1">
        <SubmitButton />
        <button type="button" onClick={() => setOpen(false)} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
          Cancel
        </button>
      </div>
    </form>
  )
}
