'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import Link from 'next/link'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { JobActionState } from '@/lib/actions/jobs.actions'
import type { Job } from '@/types'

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

interface JobFormProps {
  job?: Job & { party_name?: string; firm_name?: string; firm_priority?: number }
  firms: Firm[]
  parties: Party[]
  defaultFirmId?: string
  action: (prev: JobActionState, formData: FormData) => Promise<JobActionState>
}

const errorInputClass = 'border-destructive ring-3 ring-destructive/20 focus-visible:border-destructive focus-visible:ring-destructive/20'

const selectClass = (hasError?: boolean) =>
  cn(
    'flex h-8 w-full rounded-lg border bg-transparent px-2.5 py-1 text-sm outline-none transition-colors',
    'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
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

export function JobForm({ job, firms, parties, defaultFirmId, action }: JobFormProps) {
  const [state, formAction] = useActionState(action, null)
  const errors = state?.errors ?? {}
  const selectedFirmId = job?.firm_id ?? defaultFirmId ?? firms[0]?.id ?? ''
  const today = new Date().toISOString().slice(0, 10)
  const defaultDateReceived = job ? new Date(job.date_received).toISOString().slice(0, 10) : today
  const defaultQuotedRupees = job?.quoted_amount_paise ? (job.quoted_amount_paise / 100).toFixed(2) : ''

  return (
    <form action={formAction} className="space-y-5">
      {state?.message && (
        <div className="flex items-start gap-3 rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {state.message}
        </div>
      )}

      {/* Firm — locked once the job exists */}
      <div className="space-y-1.5">
        <Label htmlFor="firm_id">Firm <span className="text-destructive">*</span></Label>
        {job ? (
          <p className="text-sm py-1.5">#{job.firm_priority} — {job.firm_name}</p>
        ) : (
          <>
            <select id="firm_id" name="firm_id" defaultValue={selectedFirmId} className={selectClass(!!errors.firm_id)}>
              {firms.map((f) => (
                <option key={f.id} value={f.id}>
                  #{f.priority_sequence} — {f.name}{f.status === 'inactive' ? ' (inactive)' : ''}
                </option>
              ))}
            </select>
            <FieldError errors={errors.firm_id} />
          </>
        )}
      </div>

      {/* Party — locked once the job exists */}
      <div className="space-y-1.5">
        <Label htmlFor="party_id">Party <span className="text-destructive">*</span></Label>
        {job ? (
          <p className="text-sm py-1.5">{job.party_name}</p>
        ) : (
          <>
            <select id="party_id" name="party_id" defaultValue="" className={selectClass(!!errors.party_id)}>
              <option value="" disabled>— Select party —</option>
              {parties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <FieldError errors={errors.party_id} />
          </>
        )}
      </div>
      {job && <p className="text-xs text-muted-foreground -mt-3">Firm and party cannot be changed after a job is created.</p>}

      {/* Date Received */}
      <div className="space-y-1.5">
        <Label htmlFor="date_received" className={cn(errors.date_received && 'text-destructive')}>
          Date Received <span className="text-destructive">*</span>
        </Label>
        <Input
          id="date_received"
          name="date_received"
          type="date"
          defaultValue={defaultDateReceived}
          className={cn(errors.date_received && errorInputClass)}
        />
        <FieldError errors={errors.date_received} />
      </div>

      {/* Site Location */}
      <div className="space-y-1.5">
        <Label htmlFor="site_location">Site Location</Label>
        <Input id="site_location" name="site_location" defaultValue={job?.site_location ?? ''} placeholder="e.g. Ramesh Trading Co. warehouse" />
        <FieldError errors={errors.site_location} />
      </div>

      {/* Quoted Total */}
      <div className="space-y-1.5">
        <Label htmlFor="quoted_amount_rupees">Quoted Total (₹)</Label>
        <Input
          id="quoted_amount_rupees"
          name="quoted_amount_rupees"
          type="number"
          step="0.01"
          min="0"
          defaultValue={defaultQuotedRupees}
          placeholder="Leave blank if not a fixed-price job"
          className={cn('font-amount', errors.quoted_amount_paise && errorInputClass)}
        />
        <FieldError errors={errors.quoted_amount_paise} />
      </div>

      <div className="flex items-center gap-3 pt-2">
        <SubmitButton label={job ? 'Save Changes' : 'Add Job'} />
        <Link href={job ? `/jobs/${job.id}` : '/jobs'} className={cn(buttonVariants({ variant: 'outline' }))}>
          Cancel
        </Link>
      </div>
    </form>
  )
}
