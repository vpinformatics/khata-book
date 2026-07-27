'use client'

import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { PartyFirmBalanceWithFirm } from '@/lib/db/party-firm-balances.repo'
import type { SetOpeningBalanceState } from '@/lib/actions/parties.actions'

interface Firm {
  id: string
  name: string
  priority_sequence: number
}

interface PartyFirmBalancesProps {
  balances: PartyFirmBalanceWithFirm[]
  firms: Firm[]
  action: (prev: SetOpeningBalanceState, formData: FormData) => Promise<SetOpeningBalanceState>
}

function SaveButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={cn(buttonVariants({ size: 'sm', variant: 'outline' }))}>
      {pending ? 'Saving…' : 'Save'}
    </button>
  )
}

function BalanceRow({
  balance,
  action,
}: {
  balance: PartyFirmBalanceWithFirm
  action: PartyFirmBalancesProps['action']
}) {
  const [state, formAction] = useActionState(action, null)

  return (
    <form action={formAction} className="flex items-center gap-3">
      <input type="hidden" name="firm_id" value={balance.firm_id} />
      <span className="w-40 text-sm">#{balance.firm_priority} {balance.firm_name}</span>
      <Input
        name="opening_balance_rupees"
        type="number"
        step="0.01"
        defaultValue={balance.opening_balance_paise / 100}
        className="w-40"
      />
      <SaveButton />
      {state?.errors?.opening_balance_paise && (
        <span className="flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="h-3.5 w-3.5" /> {state.errors.opening_balance_paise[0]}
        </span>
      )}
    </form>
  )
}

function AddBalanceRow({
  firms,
  action,
}: {
  firms: Firm[]
  action: PartyFirmBalancesProps['action']
}) {
  const [state, formAction] = useActionState(action, null)
  const [open, setOpen] = useState(false)

  if (firms.length === 0) return null

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm text-primary hover:underline"
      >
        + Add opening balance for another firm
      </button>
    )
  }

  return (
    <form action={formAction} className="flex items-center gap-3">
      <select
        name="firm_id"
        defaultValue={firms[0].id}
        className="flex h-8 w-40 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none"
      >
        {firms.map((f) => (
          <option key={f.id} value={f.id}>
            #{f.priority_sequence} — {f.name}
          </option>
        ))}
      </select>
      <Input name="opening_balance_rupees" type="number" step="0.01" defaultValue={0} className="w-40" />
      <SaveButton />
      {state?.errors && (
        <span className="flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="h-3.5 w-3.5" /> Could not save.
        </span>
      )}
    </form>
  )
}

export function PartyFirmBalances({ balances, firms, action }: PartyFirmBalancesProps) {
  const remainingFirms = firms.filter((f) => !balances.some((b) => b.firm_id === f.id))

  return (
    <div className="space-y-3">
      <Label>Opening Balance by Firm</Label>
      <p className="text-xs text-muted-foreground">
        Negative means you owe the party. Only needed for firms this party had a balance in before digitization.
      </p>
      <div className="space-y-2">
        {balances.map((b) => (
          <BalanceRow key={b.firm_id} balance={b} action={action} />
        ))}
        <AddBalanceRow firms={remainingFirms} action={action} />
      </div>
    </div>
  )
}
