'use client'

import { useActionState, useEffect, useState } from 'react'
import { useFormStatus } from 'react-dom'
import Link from 'next/link'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { paisaToRupees } from '@/types'
import type { JobBillActionState } from '@/lib/actions/job-bills.actions'
import type { JobItemWithUnit } from '@/lib/db/job-items.repo'

interface JobBillFormProps {
  jobId: string
  unbilledItems: JobItemWithUnit[]
  action: (prev: JobBillActionState, formData: FormData) => Promise<JobBillActionState>
}

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={cn(buttonVariants(), 'min-w-28')}>
      {pending ? 'Saving…' : 'Generate Bill'}
    </button>
  )
}

function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null
  return (
    <p className="flex items-center gap-1.5 text-xs text-destructive mt-1.5">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      {errors[0]}
    </p>
  )
}

export function JobBillForm({ jobId, unbilledItems, action }: JobBillFormProps) {
  const [state, formAction] = useActionState(action, null)
  const errors = state?.errors ?? {}
  const [checked, setChecked] = useState<Set<string>>(new Set(unbilledItems.map((i) => i.id)))
  const [amountTouched, setAmountTouched] = useState(false)
  const today = new Date().toISOString().slice(0, 10)

  const selectedSumPaise = unbilledItems
    .filter((i) => checked.has(i.id))
    .reduce((sum, i) => sum + i.amount_paise, 0)

  const [amountRupees, setAmountRupees] = useState((selectedSumPaise / 100).toFixed(2))

  useEffect(() => {
    if (!amountTouched) setAmountRupees((selectedSumPaise / 100).toFixed(2))
  }, [selectedSumPaise, amountTouched])

  function toggle(id: string) {
    setChecked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  return (
    <form action={formAction} className="space-y-5">
      {state?.message && (
        <div className="flex items-start gap-3 rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {state.message}
        </div>
      )}

      {/* Items */}
      <div className="space-y-1.5">
        <Label>Items to include</Label>
        {unbilledItems.length === 0 ? (
          <p className="text-sm text-muted-foreground">No unbilled items — you can still enter a manual amount below.</p>
        ) : (
          <div className="rounded-lg border divide-y">
            {unbilledItems.map((item) => (
              <label key={item.id} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  name="item_ids"
                  value={item.id}
                  checked={checked.has(item.id)}
                  onChange={() => toggle(item.id)}
                  className="h-4 w-4 accent-primary"
                />
                <span className="flex-1">
                  {item.item}
                  {item.unit_label && <span className="text-muted-foreground"> · {item.quantity} {item.unit_label}</span>}
                </span>
                <span className="font-amount">{paisaToRupees(item.amount_paise)}</span>
              </label>
            ))}
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Selected items total: <span className="font-amount">{paisaToRupees(selectedSumPaise)}</span>
        </p>
      </div>

      {/* Bill Type */}
      <div className="space-y-1.5">
        <Label className={cn(errors.bill_type && 'text-destructive')}>
          Bill Type <span className="text-destructive">*</span>
        </Label>
        <div className="flex gap-4">
          {(['gst', 'cash'] as const).map((bt) => (
            <label key={bt} className="flex items-center gap-2 cursor-pointer text-sm">
              <input type="radio" name="bill_type" value={bt} defaultChecked={bt === 'gst'} className="h-4 w-4 accent-primary" />
              {bt === 'gst' ? 'GST (INV)' : 'Cash (INVC)'}
            </label>
          ))}
        </div>
        <FieldError errors={errors.bill_type} />
      </div>

      {/* Date */}
      <div className="space-y-1.5">
        <Label htmlFor="date">Date <span className="text-destructive">*</span></Label>
        <Input id="date" name="date" type="date" defaultValue={today} />
        <FieldError errors={errors.date} />
      </div>

      {/* Amount */}
      <div className="space-y-1.5">
        <Label htmlFor="amount_rupees" className={cn(errors.amount_paise && 'text-destructive')}>
          Amount (₹) <span className="text-destructive">*</span>
        </Label>
        <Input
          id="amount_rupees"
          name="amount_rupees"
          type="number"
          step="0.01"
          min="0.01"
          value={amountRupees}
          onChange={(e) => { setAmountTouched(true); setAmountRupees(e.target.value) }}
          className="font-amount"
        />
        {amountTouched && Math.round(parseFloat(amountRupees || '0') * 100) !== selectedSumPaise && (
          <p className="text-xs text-amber-700">
            Note: this differs from the selected items&apos; total ({paisaToRupees(selectedSumPaise)}) — that&apos;s fine, jobs sometimes get re-quoted.
          </p>
        )}
        <FieldError errors={errors.amount_paise} />
      </div>

      {/* Notes */}
      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes</Label>
        <textarea
          id="notes"
          name="notes"
          rows={2}
          className="flex min-h-[4rem] w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground resize-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>

      <div className="flex items-center gap-3 pt-2">
        <SubmitButton />
        <Link href={`/jobs/${jobId}`} className={cn(buttonVariants({ variant: 'outline' }))}>
          Cancel
        </Link>
      </div>
    </form>
  )
}
