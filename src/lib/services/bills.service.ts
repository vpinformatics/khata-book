import { transaction } from '@/lib/db/query'
import { createBill as insertBill, getNextBillNo, updateBill as updateBillRepo } from '@/lib/db/bills.repo'
import { logAudit } from '@/lib/db/audit.repo'
import { CreateBillInput, UpdateBillInput, LineItemInput } from '@/lib/validators/bills.schema'
import { Bill, BillLineItem, BillTaxBreakdownEntry, BillTaxType } from '@/types'

// For each line item: amount = qty * rate; tax = amount * rate% ; split per bill-level
// tax_type (CGST+SGST half each for intra-state, full IGST for inter-state, none = 0)
function calculateLineItem(input: LineItemInput, taxType: BillTaxType): BillLineItem {
  const amountPaise = Math.round(input.quantity * input.rate_paise)
  const taxAmountPaise = Math.round(amountPaise * (input.tax_rate_percent / 100))

  let cgst = 0, sgst = 0, igst = 0
  if (taxType === 'CGST_SGST') {
    cgst = Math.round(taxAmountPaise / 2)
    sgst = taxAmountPaise - cgst
  } else if (taxType === 'IGST') {
    igst = taxAmountPaise
  }

  return {
    description: input.description,
    quantity: input.quantity,
    rate_paise: input.rate_paise,
    amount_paise: amountPaise,
    tax_rate_percent: input.tax_rate_percent,
    cgst_paise: cgst,
    sgst_paise: sgst,
    igst_paise: igst,
  }
}

function computeTotals(lineItems: BillLineItem[]): {
  subtotal_paise: number
  tax_paise: number
  total_paise: number
  tax_details: BillTaxBreakdownEntry[]
} {
  const subtotal_paise = lineItems.reduce((sum, i) => sum + i.amount_paise, 0)
  const tax_paise = lineItems.reduce((sum, i) => sum + i.cgst_paise + i.sgst_paise + i.igst_paise, 0)

  // Roll up tax by (type, rate) across all lines — e.g. two lines at CGST 9% merge into one entry.
  // item.tax_rate_percent is the line's TOTAL rate (e.g. 18% for CGST+SGST combined),
  // so CGST/SGST components are each reported at half that — IGST reports the full rate.
  const rollup = new Map<string, BillTaxBreakdownEntry>()
  for (const item of lineItems) {
    const addEntry = (type: 'CGST' | 'SGST' | 'IGST', amount: number, ratePercent: number) => {
      if (amount === 0) return
      const key = `${type}:${ratePercent}`
      const existing = rollup.get(key)
      if (existing) existing.amount_paise += amount
      else rollup.set(key, { type, rate_percent: ratePercent, amount_paise: amount })
    }
    addEntry('CGST', item.cgst_paise, item.tax_rate_percent / 2)
    addEntry('SGST', item.sgst_paise, item.tax_rate_percent / 2)
    addEntry('IGST', item.igst_paise, item.tax_rate_percent)
  }

  return { subtotal_paise, tax_paise, total_paise: subtotal_paise + tax_paise, tax_details: [...rollup.values()] }
}

export async function createBillWithTotals(input: CreateBillInput, createdBy: string): Promise<Bill> {
  const lineItems = input.line_items.map((li) => calculateLineItem(li, input.tax_type))
  const totals = computeTotals(lineItems)

  return transaction(async (client) => {
    await client.query('SELECT id FROM firms WHERE id = $1 FOR UPDATE', [input.firm_id])
    const billNo = await getNextBillNo(input.firm_id, client)

    const bill = await insertBill(
      {
        firm_id: input.firm_id,
        party_id: input.party_id,
        bill_no: billNo,
        vendor_bill_no: input.vendor_bill_no ?? null,
        date: new Date(input.date) as unknown as Date,
        subtotal_paise: totals.subtotal_paise,
        tax_paise: totals.tax_paise,
        total_paise: totals.total_paise,
        tax_type: input.tax_type,
        tax_details: totals.tax_details,
        line_items: lineItems,
        attachment_url: input.attachment_url ?? null,
        created_by: createdBy,
        updated_by: createdBy,
      },
      client
    )

    await logAudit(
      {
        entity_name: 'bills',
        entity_id: bill.id,
        action: 'create',
        new_value: bill as unknown as Record<string, unknown>,
        user_id: createdBy,
      },
      client
    )

    return bill
  })
}

export async function updateBillWithTotals(
  id: string,
  input: UpdateBillInput,
  existing: Bill,
  updatedBy: string
): Promise<Bill | null> {
  const lineItems = input.line_items.map((li) => calculateLineItem(li, input.tax_type))
  const totals = computeTotals(lineItems)

  const updated = await updateBillRepo(id, {
    vendor_bill_no: input.vendor_bill_no ?? null,
    date: new Date(input.date) as unknown as Date,
    subtotal_paise: totals.subtotal_paise,
    tax_paise: totals.tax_paise,
    total_paise: totals.total_paise,
    tax_type: input.tax_type,
    tax_details: totals.tax_details,
    line_items: lineItems,
    attachment_url: input.attachment_url ?? null,
  }, updatedBy)

  if (!updated) return null

  await logAudit({
    entity_name: 'bills',
    entity_id: id,
    action: 'update',
    old_value: existing as unknown as Record<string, unknown>,
    new_value: updated as unknown as Record<string, unknown>,
    user_id: updatedBy,
  })

  return updated
}
