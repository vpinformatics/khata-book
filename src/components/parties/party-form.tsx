'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import Link from 'next/link'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Party } from '@/types'
import type { PartyActionState } from '@/lib/actions/parties.actions'

interface PartyFormProps {
  party?: Party
  action: (prev: PartyActionState, formData: FormData) => Promise<PartyActionState>
}

const errorInputClass = 'border-destructive ring-3 ring-destructive/20 focus-visible:border-destructive focus-visible:ring-destructive/20'

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={cn(buttonVariants(), 'min-w-24')}>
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

export function PartyForm({ party, action }: PartyFormProps) {
  const [state, formAction] = useActionState(action, null)
  const errors = state?.errors ?? {}

  return (
    <form action={formAction} className="space-y-5">
      {state?.message && (
        <div className="flex items-start gap-3 rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {state.message}
        </div>
      )}

      {/* Party Name */}
      <div className="space-y-1.5">
        <Label htmlFor="name" className={cn(errors.name && 'text-destructive')}>
          Party Name <span className="text-destructive">*</span>
        </Label>
        <Input
          id="name"
          name="name"
          defaultValue={party?.name ?? ''}
          placeholder="e.g. Ramesh Trading Co."
          className={cn(errors.name && errorInputClass)}
        />
        <FieldError errors={errors.name} />
      </div>

      {/* Contact */}
      <div className="space-y-1.5">
        <Label htmlFor="contact" className={cn(errors.contact && 'text-destructive')}>
          Contact / Phone
        </Label>
        <Input
          id="contact"
          name="contact"
          defaultValue={party?.contact ?? ''}
          placeholder="e.g. 9876543210"
          className={cn(errors.contact && errorInputClass)}
        />
        <FieldError errors={errors.contact} />
      </div>

      {/* Address */}
      <div className="space-y-1.5">
        <Label htmlFor="address" className={cn(errors.address && 'text-destructive')}>
          Billing Address
        </Label>
        <textarea
          id="address"
          name="address"
          defaultValue={party?.address ?? ''}
          placeholder="e.g. 12 MG Road, Ahmedabad, Gujarat"
          rows={2}
          className={cn(
            'flex min-h-[4rem] w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground resize-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
            errors.address && errorInputClass
          )}
        />
        <FieldError errors={errors.address} />
      </div>

      <div className="flex items-center gap-3 pt-2">
        <SubmitButton label={party ? 'Save Changes' : 'Add Party'} />
        <Link href="/parties" className={cn(buttonVariants({ variant: 'outline' }))}>
          Cancel
        </Link>
      </div>
    </form>
  )
}
