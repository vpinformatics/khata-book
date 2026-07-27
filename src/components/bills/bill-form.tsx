'use client'

import { useActionState, useState, type ComponentType, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'
import Link from 'next/link'
import { AlertCircle, FileText, Plus, Receipt, ScrollText, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { paisaToRupees } from '@/types'
import type { Bill, BillTaxType, TaxRate } from '@/types'
import type { BillActionState } from '@/lib/actions/bills.actions'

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

interface LineItemRow {
  description: string
  quantity: string
  rate: string
  taxPercent: string
}

interface BillFormProps {
  bill?: Bill & { party_name?: string; firm_name?: string; firm_priority?: number }
  firms: Firm[]
  parties: Party[]
  taxRates: TaxRate[]
  defaultFirmId?: string
  action: (prev: BillActionState, formData: FormData) => Promise<BillActionState>
}

const errorInputClass = 'border-destructive ring-3 ring-destructive/20 focus-visible:border-destructive focus-visible:ring-destructive/20'

const selectClass = (hasError?: boolean) =>
  cn(
    'flex h-8 w-full rounded-lg border bg-transparent px-2.5 py-1 text-sm outline-none transition-colors',
    'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
    hasError ? errorInputClass : 'border-input'
  )

function emptyRow(): LineItemRow {
  return { description: '', quantity: '1', rate: '', taxPercent: '0' }
}

function rowsFromBill(bill?: BillFormProps['bill']): LineItemRow[] {
  if (!bill || bill.line_items.length === 0) return [emptyRow()]
  return bill.line_items.map((li) => ({
    description: li.description,
    quantity: String(li.quantity),
    rate: (li.rate_paise / 100).toFixed(2),
    taxPercent: String(li.tax_rate_percent),
  }))
}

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

function SectionCard({
  icon: Icon,
  title,
  children,
}: {
  icon: ComponentType<{ className?: string }>
  title: string
  children: ReactNode
}) {
  return (
    <div className="rounded-xl border bg-card shadow-sm">
      <div className="flex items-center gap-2 border-b bg-muted/30 px-4 py-2.5 rounded-t-xl">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      </div>
      <div className="p-4 space-y-4">{children}</div>
    </div>
  )
}

export function BillForm({ bill, firms, parties, taxRates, defaultFirmId, action }: BillFormProps) {
  const [state, formAction] = useActionState(action, null)
  const errors = state?.errors ?? {}
  const selectedFirmId = bill?.firm_id ?? defaultFirmId ?? firms[0]?.id ?? ''
  const today = new Date().toISOString().slice(0, 10)
  const defaultDate = bill ? new Date(bill.date).toISOString().slice(0, 10) : today

  const [taxType, setTaxType] = useState<BillTaxType>(bill?.tax_type ?? 'none')
  const [rows, setRows] = useState<LineItemRow[]>(rowsFromBill(bill))

  const gstOptions = [...new Set(
    taxRates.filter((t) => t.type === 'CGST').map((t) => t.rate_percent * 2)
  )].sort((a, b) => a - b)
  const igstOptions = [...new Set(
    taxRates.filter((t) => t.type === 'IGST').map((t) => t.rate_percent)
  )].sort((a, b) => a - b)
  const taxOptions = taxType === 'CGST_SGST' ? gstOptions : taxType === 'IGST' ? igstOptions : []

  function updateRow(i: number, field: keyof LineItemRow, value: string) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)))
  }

  function addRow() {
    setRows((prev) => [...prev, emptyRow()])
  }

  function removeRow(i: number) {
    setRows((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev))
  }

  // Live totals preview — mirrors the server-side calculation in bills.service.ts
  const computed = rows.map((r) => {
    const qty = parseFloat(r.quantity) || 0
    const ratePaise = Math.round((parseFloat(r.rate) || 0) * 100)
    const amount = Math.round(qty * ratePaise)
    const taxPercent = parseFloat(r.taxPercent) || 0
    const tax = Math.round(amount * (taxPercent / 100))
    return { amount, tax }
  })
  const subtotal = computed.reduce((s, c) => s + c.amount, 0)
  const totalTax = taxType === 'none' ? 0 : computed.reduce((s, c) => s + c.tax, 0)
  const total = subtotal + totalTax

  return (
    <form action={formAction} className="space-y-6">
      {state?.message && (
        <div className="flex items-start gap-3 rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {state.message}
        </div>
      )}

      <SectionCard icon={Receipt} title="Bill Details">
        <div className="grid grid-cols-2 gap-4">
          {/* Firm — locked once the bill exists */}
          <div className="space-y-1.5">
            <Label htmlFor="firm_id">Firm <span className="text-destructive">*</span></Label>
            {bill ? (
              <p className="text-sm py-1.5">#{bill.firm_priority} — {bill.firm_name}</p>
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

          {/* Party — locked once the bill exists */}
          <div className="space-y-1.5">
            <Label htmlFor="party_id">Party <span className="text-destructive">*</span></Label>
            {bill ? (
              <p className="text-sm py-1.5">{bill.party_name}</p>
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
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="vendor_bill_no">Vendor Bill No</Label>
            <Input id="vendor_bill_no" name="vendor_bill_no" defaultValue={bill?.vendor_bill_no ?? ''} placeholder="Supplier's own reference" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="date" className={cn(errors.date && 'text-destructive')}>
              Bill Date <span className="text-destructive">*</span>
            </Label>
            <Input id="date" name="date" type="date" defaultValue={defaultDate} className={cn(errors.date && errorInputClass)} />
            <FieldError errors={errors.date} />
          </div>
        </div>

        {/* Tax Type — segmented control */}
        <div className="space-y-1.5">
          <Label className={cn(errors.tax_type && 'text-destructive')}>Tax Type <span className="text-destructive">*</span></Label>
          <div className="inline-flex rounded-lg border bg-muted/30 p-1 gap-1">
            {([
              ['none', 'None'],
              ['CGST_SGST', 'CGST + SGST'],
              ['IGST', 'IGST'],
            ] as const).map(([value, label]) => (
              <label
                key={value}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm cursor-pointer transition-colors',
                  taxType === value
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                )}
              >
                <input
                  type="radio"
                  name="tax_type"
                  value={value}
                  checked={taxType === value}
                  onChange={() => setTaxType(value)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
          <FieldError errors={errors.tax_type} />
        </div>
      </SectionCard>

      {/* Line Items */}
      <SectionCard icon={ScrollText} title="Line Items">
        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                <th className="text-left px-2 py-2 font-medium text-muted-foreground">Description</th>
                <th className="text-right px-2 py-2 font-medium text-muted-foreground w-[90px]">Qty</th>
                <th className="text-right px-2 py-2 font-medium text-muted-foreground w-[110px]">Rate (₹)</th>
                <th className="text-right px-2 py-2 font-medium text-muted-foreground w-[100px]">Tax %</th>
                <th className="text-right px-2 py-2 font-medium text-muted-foreground w-[110px]">Amount</th>
                <th className="w-[40px]"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row, i) => (
                <tr key={i} className="group hover:bg-muted/20 transition-colors">
                  <td className="px-2 py-1.5">
                    <Input
                      name="li_description"
                      value={row.description}
                      onChange={(e) => updateRow(i, 'description', e.target.value)}
                      placeholder="e.g. Compressor spare parts"
                      className="h-8 text-sm"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <Input
                      name="li_quantity"
                      type="number" step="0.01"
                      value={row.quantity}
                      onChange={(e) => updateRow(i, 'quantity', e.target.value)}
                      className="h-8 text-sm text-right font-amount"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <Input
                      name="li_rate_rupees"
                      type="number" step="0.01" min="0"
                      value={row.rate}
                      onChange={(e) => updateRow(i, 'rate', e.target.value)}
                      className="h-8 text-sm text-right font-amount"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <Input
                      name="li_tax_rate_percent"
                      type="number" step="0.01" min="0" max="100"
                      value={row.taxPercent}
                      onChange={(e) => updateRow(i, 'taxPercent', e.target.value)}
                      disabled={taxType === 'none'}
                      list={`tax-options-${i}`}
                      className="h-8 text-sm text-right font-amount"
                    />
                    <datalist id={`tax-options-${i}`}>
                      {taxOptions.map((o) => <option key={o} value={o} />)}
                    </datalist>
                  </td>
                  <td className="px-2 py-1.5 text-right font-amount font-medium">
                    {paisaToRupees(computed[i].amount + (taxType === 'none' ? 0 : computed[i].tax))}
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => removeRow(i)}
                      disabled={rows.length === 1}
                      title="Remove line"
                      className="text-destructive/70 hover:text-destructive disabled:opacity-30 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" onClick={addRow} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'gap-1.5')}>
          <Plus className="h-3.5 w-3.5" /> Add Line
        </button>
        <FieldError errors={errors.line_items} />

        {/* Totals */}
        <div className="rounded-lg border-2 border-primary/10 bg-muted/20 p-4 max-w-xs ml-auto space-y-1.5 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="font-amount">{paisaToRupees(subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span className="font-amount">{paisaToRupees(totalTax)}</span></div>
          <div className="flex justify-between items-baseline font-semibold pt-2 border-t">
            <span>Total</span>
            <span className="font-amount text-lg">{paisaToRupees(total)}</span>
          </div>
        </div>
      </SectionCard>

      {/* Attachment URL */}
      <SectionCard icon={FileText} title="Attachment">
        <div className="space-y-1.5">
          <Label htmlFor="attachment_url">Attachment URL</Label>
          <Input id="attachment_url" name="attachment_url" defaultValue={bill?.attachment_url ?? ''} placeholder="Path/URL to scanned bill, if stored" />
          <p className="text-xs text-muted-foreground">Stored on the local filesystem — paste the file path or URL once uploaded elsewhere.</p>
        </div>
      </SectionCard>

      <div className="flex items-center gap-3 pt-2">
        <SubmitButton label={bill ? 'Save Changes' : 'Create Bill'} />
        <Link href={bill ? `/bills/${bill.id}` : '/bills'} className={cn(buttonVariants({ variant: 'outline' }))}>
          Cancel
        </Link>
      </div>
    </form>
  )
}
