'use client'

import { useActionState, useEffect, useState, useTransition } from 'react'
import { useFormStatus } from 'react-dom'
import { AlertCircle, Pencil, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { paisaToRupees } from '@/types'
import { useItemAmount } from './use-item-amount'
import type { JobItemWithUnit } from '@/lib/db/job-items.repo'
import type { JobActionState } from '@/lib/actions/jobs.actions'

interface JobItemRowProps {
  item: JobItemWithUnit
  existingUnits: string[]
  updateAction: (prev: JobActionState, formData: FormData) => Promise<JobActionState>
  onDelete: () => Promise<void>
}

function SaveButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={cn(buttonVariants({ size: 'sm' }))}>
      {pending ? 'Saving…' : 'Save'}
    </button>
  )
}

export function JobItemRow({ item, existingUnits, updateAction, onDelete }: JobItemRowProps) {
  const [editing, setEditing] = useState(false)
  const [isDeleting, startDelete] = useTransition()
  const [state, formAction] = useActionState(updateAction, null)
  const errors = state?.errors ?? {}
  const [itemText, setItemText] = useState(item.item)
  const [unitLabel, setUnitLabel] = useState(item.unit_label ?? '')
  const {
    quantity, setQuantity, rate, setRate, amount, setAmount, reset: resetAmount,
  } = useItemAmount(
    String(item.quantity),
    item.rate_paise !== null ? (item.rate_paise / 100).toFixed(2) : '',
    (item.amount_paise / 100).toFixed(2)
  )

  useEffect(() => {
    if (state && !state.errors) setEditing(false)
  }, [state])

  function startEditing() {
    setItemText(item.item)
    setUnitLabel(item.unit_label ?? '')
    resetAmount(
      String(item.quantity),
      item.rate_paise !== null ? (item.rate_paise / 100).toFixed(2) : '',
      (item.amount_paise / 100).toFixed(2)
    )
    setEditing(true)
  }

  function handleDelete() {
    if (!confirm(`Delete item "${item.item}"? This cannot be undone.`)) return
    startDelete(() => onDelete())
  }

  const editable = !item.bill_id

  if (editing) {
    return (
      <form action={formAction} className="grid grid-cols-2 md:grid-cols-6 gap-3 items-start px-3 py-2 bg-muted/20">
        <div className="col-span-2 space-y-1">
          <Input name="item" value={itemText} onChange={(e) => setItemText(e.target.value)} className="h-8 text-sm" />
          {errors.item && <p className="text-xs text-destructive">{errors.item[0]}</p>}
        </div>
        <div className="space-y-1">
          <Input name="unit_label" value={unitLabel} onChange={(e) => setUnitLabel(e.target.value)} list={`unit-suggestions-edit-${item.id}`} className="h-8 text-sm" />
          <datalist id={`unit-suggestions-edit-${item.id}`}>
            {existingUnits.map((u) => <option key={u} value={u} />)}
          </datalist>
        </div>
        <div className="space-y-1">
          <Input name="quantity" type="number" step="0.01" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="h-8 text-sm font-amount" />
        </div>
        <div className="space-y-1">
          <Input name="rate_rupees" type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} className="h-8 text-sm font-amount" />
        </div>
        <div className="flex items-end gap-2">
          <Input name="amount_rupees" type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-8 text-sm font-amount" />
        </div>
        <div className="col-span-2 md:col-span-6 flex items-center gap-2">
          <SaveButton />
          <button type="button" onClick={() => setEditing(false)} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
            Cancel
          </button>
          {state?.message && (
            <span className="flex items-center gap-1 text-xs text-destructive">
              <AlertCircle className="h-3.5 w-3.5" /> {state.message}
            </span>
          )}
        </div>
      </form>
    )
  }

  return (
    <div className="flex items-center justify-between px-3 py-2 text-sm">
      <div>
        <span>{item.item}</span>
        {item.unit_label && <span className="text-muted-foreground"> · {item.quantity} {item.unit_label}</span>}
      </div>
      <div className="flex items-center gap-2">
        <span className="font-amount">{paisaToRupees(item.amount_paise)}</span>
        {item.bill_id ? (
          <Badge variant="outline" className="text-xs">Billed</Badge>
        ) : (
          <Badge className="text-xs bg-amber-100 text-amber-800 border-0">Unbilled</Badge>
        )}
        {editable && (
          <>
            <button onClick={startEditing} title="Edit item" className="text-muted-foreground hover:text-foreground transition-colors">
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button onClick={handleDelete} disabled={isDeleting} title="Delete item" className="text-muted-foreground hover:text-destructive disabled:opacity-40 transition-colors">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  )
}
