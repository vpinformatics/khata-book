'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import Link from 'next/link'
import { AlertCircle, Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Voucher } from '@/types'
import type { VoucherActionState } from '@/lib/actions/vouchers.actions'

interface Firm {
  id: string
  name: string
  priority_sequence: number
  status: string
}

interface Party {
  id: string
  name: string
}

interface VoucherFormProps {
  voucher?: Voucher
  firms: Firm[]
  parties: Party[]
  defaultFirmId?: string
  isRestricted?: boolean
  action: (prev: VoucherActionState, formData: FormData) => Promise<VoucherActionState>
}

const errorInputClass = 'border-destructive ring-3 ring-destructive/20 focus-visible:border-destructive focus-visible:ring-destructive/20'

const selectClass = (hasError?: boolean) =>
  cn(
    'flex h-8 w-full rounded-lg border bg-transparent px-2.5 py-1 text-sm outline-none transition-colors',
    'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
    'disabled:cursor-not-allowed disabled:opacity-50',
    hasError ? errorInputClass : 'border-input'
  )

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={cn(buttonVariants(), 'min-w-28')}>
      {pending ? 'Saving…' : label}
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

function ReadonlyBadge() {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Lock className="h-3 w-3" /> locked
    </span>
  )
}

export function VoucherForm({
  voucher,
  firms,
  parties,
  defaultFirmId,
  isRestricted = false,
  action,
}: VoucherFormProps) {
  const [state, formAction] = useActionState(action, null)
  const errors = state?.errors ?? {}

  const selectedFirmId = voucher?.firm_id ?? defaultFirmId ?? firms[0]?.id ?? ''
  const defaultDate = voucher
    ? new Date(voucher.date).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10)
  const defaultAmountRupees = voucher ? (voucher.amount_paise / 100).toFixed(2) : ''

  return (
    <form action={formAction} className="space-y-5">
      {state?.message && (
        <div className="flex items-start gap-3 rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {state.message}
        </div>
      )}

      {isRestricted && (
        <div className="flex items-start gap-3 rounded-md bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
          <Lock className="h-4 w-4 mt-0.5 shrink-0" />
          This voucher is older than 6 hours. Only date and narration can be changed.
        </div>
      )}

      {/* Firm */}
      <div className="space-y-1.5">
        <Label htmlFor="firm_id" className={cn(errors.firm_id && 'text-destructive')}>
          Firm <span className="text-destructive">*</span>
          {(voucher || isRestricted) && <span className="ml-2"><ReadonlyBadge /></span>}
        </Label>
        {voucher ? (
          <input type="hidden" name="firm_id" value={voucher.firm_id} />
        ) : null}
        <select
          id="firm_id"
          name="firm_id"
          defaultValue={selectedFirmId}
          disabled={!!voucher}
          className={selectClass(!!errors.firm_id)}
        >
          {firms.map((f) => (
            <option key={f.id} value={f.id}>
              #{f.priority_sequence} — {f.name}{f.status === 'inactive' ? ' (inactive)' : ''}
            </option>
          ))}
        </select>
        <FieldError errors={errors.firm_id} />
      </div>

      {/* Party (optional) */}
      <div className="space-y-1.5">
        <Label htmlFor="party_id" className={cn(errors.party_id && 'text-destructive')}>
          Party
          {isRestricted && <span className="ml-2"><ReadonlyBadge /></span>}
        </Label>
        {isRestricted && voucher ? (
          <input type="hidden" name="party_id" value={voucher.party_id ?? ''} />
        ) : null}
        <select
          id="party_id"
          name="party_id"
          defaultValue={voucher?.party_id ?? ''}
          disabled={isRestricted}
          className={selectClass(!!errors.party_id)}
        >
          <option value="">— No party (general entry) —</option>
          {parties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <FieldError errors={errors.party_id} />
      </div>

      {/* Date */}
      <div className="space-y-1.5">
        <Label htmlFor="date" className={cn(errors.date && 'text-destructive')}>
          Date <span className="text-destructive">*</span>
        </Label>
        <Input
          id="date"
          name="date"
          type="date"
          defaultValue={defaultDate}
          className={cn(errors.date && errorInputClass)}
        />
        <FieldError errors={errors.date} />
      </div>

      {/* Type */}
      <div className="space-y-1.5">
        <Label htmlFor="type" className={cn(errors.type && 'text-destructive')}>
          Payment Mode <span className="text-destructive">*</span>
          {isRestricted && <span className="ml-2"><ReadonlyBadge /></span>}
        </Label>
        {isRestricted && voucher ? (
          <input type="hidden" name="type" value={voucher.type} />
        ) : null}
        <select
          id="type"
          name="type"
          defaultValue={voucher?.type ?? 'cash'}
          disabled={isRestricted}
          className={selectClass(!!errors.type)}
        >
          <option value="cash">Cash</option>
          <option value="bank">Bank</option>
          <option value="neft">NEFT / Online</option>
        </select>
        <FieldError errors={errors.type} />
      </div>

      {/* Entry Type */}
      <div className="space-y-1.5">
        <Label className={cn(errors.entry_type && 'text-destructive')}>
          Entry Type <span className="text-destructive">*</span>
          {isRestricted && <span className="ml-2"><ReadonlyBadge /></span>}
        </Label>
        {isRestricted && voucher ? (
          <input type="hidden" name="entry_type" value={voucher.entry_type} />
        ) : null}
        <div className="flex gap-4">
          {(['credit', 'debit'] as const).map((et) => (
            <label
              key={et}
              className={cn(
                'flex items-center gap-2 cursor-pointer text-sm',
                isRestricted && 'opacity-50 cursor-not-allowed'
              )}
            >
              <input
                type="radio"
                name="entry_type"
                value={et}
                defaultChecked={(voucher?.entry_type ?? 'credit') === et}
                disabled={isRestricted}
                className="h-4 w-4 accent-primary"
              />
              <span className={cn(
                'font-medium',
                et === 'credit' ? 'text-emerald-700' : 'text-rose-700'
              )}>
                {et === 'credit' ? 'Credit (Money In ↑)' : 'Debit (Money Out ↓)'}
              </span>
            </label>
          ))}
        </div>
        <FieldError errors={errors.entry_type} />
      </div>

      {/* Amount */}
      <div className="space-y-1.5">
        <Label htmlFor="amount_rupees" className={cn(errors.amount_paise && 'text-destructive')}>
          Amount (₹) <span className="text-destructive">*</span>
          {isRestricted && <span className="ml-2"><ReadonlyBadge /></span>}
        </Label>
        {isRestricted && voucher ? (
          <input type="hidden" name="amount_rupees" value={(voucher.amount_paise / 100).toFixed(2)} />
        ) : null}
        <Input
          id="amount_rupees"
          name="amount_rupees"
          type="number"
          step="0.01"
          min="0.01"
          placeholder="0.00"
          defaultValue={defaultAmountRupees}
          disabled={isRestricted}
          className={cn('font-amount', errors.amount_paise && errorInputClass)}
        />
        <FieldError errors={errors.amount_paise} />
      </div>

      {/* Narration */}
      <div className="space-y-1.5">
        <Label htmlFor="narration">Narration</Label>
        <textarea
          id="narration"
          name="narration"
          rows={2}
          placeholder="e.g. Payment received for invoice #123"
          defaultValue={voucher?.narration ?? ''}
          className={cn(
            'flex min-h-[4rem] w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none',
            'placeholder:text-muted-foreground resize-none',
            'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
            errors.narration && errorInputClass
          )}
        />
        <FieldError errors={errors.narration} />
      </div>

      <div className="flex items-center gap-3 pt-2">
        <SubmitButton label={voucher ? 'Save Changes' : 'Add Entry'} />
        <Link href="/vouchers" className={cn(buttonVariants({ variant: 'outline' }))}>
          Cancel
        </Link>
      </div>
    </form>
  )
}
