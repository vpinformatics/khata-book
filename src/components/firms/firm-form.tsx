'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import Link from 'next/link'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { Firm } from '@/types'
import type { FirmActionState } from '@/lib/actions/firms.actions'

interface FirmFormProps {
  firm?: Firm
  action: (prev: FirmActionState, formData: FormData) => Promise<FirmActionState>
}

const errorInputClass = 'border-destructive ring-3 ring-destructive/20 focus-visible:border-destructive focus-visible:ring-destructive/20'

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(buttonVariants(), 'min-w-24')}
    >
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

export function FirmForm({ firm, action }: FirmFormProps) {
  const [state, formAction] = useActionState(action, null)

  const errors = state?.errors ?? {}
  const defaultThresholdRupees = firm ? firm.threshold_paise / 100 : 2000000

  return (
    <form action={formAction} className="space-y-5">
      {state?.message && (
        <div className="flex items-start gap-3 rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {state.message}
        </div>
      )}

      {/* Firm Name */}
      <div className="space-y-1.5">
        <Label htmlFor="name" className={cn(errors.name && 'text-destructive')}>
          Firm Name <span className="text-destructive">*</span>
        </Label>
        <Input
          id="name"
          name="name"
          defaultValue={firm?.name ?? ''}
          placeholder="e.g. Sanjay Enterprises"
          className={cn(errors.name && errorInputClass)}
        />
        <FieldError errors={errors.name} />
      </div>

      {/* MSME Reg No */}
      <div className="space-y-1.5">
        <Label htmlFor="msme_reg_no" className={cn(errors.msme_reg_no && 'text-destructive')}>
          MSME Registration No.
        </Label>
        <Input
          id="msme_reg_no"
          name="msme_reg_no"
          defaultValue={firm?.msme_reg_no ?? ''}
          placeholder="e.g. UDYAM-GJ-00-0000000"
          className={cn(errors.msme_reg_no && errorInputClass)}
        />
        <FieldError errors={errors.msme_reg_no} />
      </div>

      {/* Address */}
      <div className="space-y-1.5">
        <Label htmlFor="address" className={cn(errors.address && 'text-destructive')}>
          Address
        </Label>
        <Textarea
          id="address"
          name="address"
          defaultValue={firm?.address ?? ''}
          placeholder="Full business address"
          rows={3}
          className={cn(errors.address && errorInputClass)}
        />
        <FieldError errors={errors.address} />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {/* Priority Sequence */}
        <div className="space-y-1.5">
          <Label htmlFor="priority_sequence" className={cn(errors.priority_sequence && 'text-destructive')}>
            Priority / Sequence <span className="text-destructive">*</span>
          </Label>
          <Input
            id="priority_sequence"
            name="priority_sequence"
            type="number"
            min={1}
            defaultValue={firm?.priority_sequence ?? 1}
            className={cn(errors.priority_sequence && errorInputClass)}
          />
          <p className="text-xs text-muted-foreground">
            Lower number = receives entries first
          </p>
          <FieldError errors={errors.priority_sequence} />
        </div>

        {/* Threshold */}
        <div className="space-y-1.5">
          <Label htmlFor="threshold_rupees" className={cn(errors.threshold_paise && 'text-destructive')}>
            Turnover Threshold (₹) <span className="text-destructive">*</span>
          </Label>
          <Input
            id="threshold_rupees"
            name="threshold_rupees"
            type="number"
            min={1}
            step={1}
            defaultValue={defaultThresholdRupees}
            className={cn(errors.threshold_paise && errorInputClass)}
          />
          <p className="text-xs text-muted-foreground">
            Default ₹20,00,000 (₹20 lakh)
          </p>
          <FieldError errors={errors.threshold_paise} />
        </div>
      </div>

      {/* Status */}
      <div className="space-y-1.5">
        <Label htmlFor="status" className={cn(errors.status && 'text-destructive')}>
          Status
        </Label>
        <select
          id="status"
          name="status"
          defaultValue={firm?.status ?? 'active'}
          className={cn(
            'flex h-8 w-full rounded-lg border bg-transparent px-2.5 py-1 text-sm outline-none transition-colors',
            'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
            'disabled:cursor-not-allowed disabled:opacity-50',
            errors.status ? errorInputClass : 'border-input'
          )}
        >
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <FieldError errors={errors.status} />
      </div>

      <div className="flex items-center gap-3 pt-2">
        <SubmitButton label={firm ? 'Save Changes' : 'Create Firm'} />
        <Link href="/firms" className={cn(buttonVariants({ variant: 'outline' }))}>
          Cancel
        </Link>
      </div>
    </form>
  )
}
