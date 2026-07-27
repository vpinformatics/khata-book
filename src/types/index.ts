// All monetary values are stored in paise (₹1 = 100 paise)
// Convert to rupees only at the display layer

export type VoucherType = 'cash' | 'bank' | 'neft'
export type EntryType = 'debit' | 'credit'
export type FirmStatus = 'active' | 'inactive'
export type InstallmentStatus = 'pending' | 'paid' | 'overdue'
export type AuditAction = 'create' | 'update' | 'delete'
export type JobStatus = 'received' | 'in_progress' | 'billed' | 'closed' | 'cancelled'
export type JobBillType = 'gst' | 'cash'
export type JobAdvanceTransactionMode = 'upi' | 'cash' | 'cheque' | 'online'
export type BillTaxType = 'CGST_SGST' | 'IGST' | 'none'

export interface Firm {
  id: string
  name: string
  msme_reg_no: string | null
  address: string | null
  priority_sequence: number
  financial_year_turnover_paise: number
  turnover_financial_year: string
  threshold_paise: number
  status: FirmStatus
  created_at: Date
  updated_at: Date
}

export interface Party {
  id: string
  name: string
  contact: string | null
  address: string | null
  created_by: string
  created_at: Date
  updated_by: string
  updated_at: Date
}

export interface PartyFirmBalance {
  party_id: string
  firm_id: string
  opening_balance_paise: number
  updated_by: string
  updated_at: Date
}

export interface Voucher {
  id: string
  firm_id: string
  party_id: string | null
  voucher_no: string
  financial_year: string
  date: Date
  type: VoucherType
  entry_type: EntryType
  amount_paise: number
  running_balance_paise: number
  narration: string | null
  is_deleted: boolean
  created_by: string
  created_at: Date
  updated_by: string
  updated_at: Date
}

export interface Installment {
  id: string
  firm_id: string
  party_id: string
  amount_paise: number
  due_date: Date
  status: InstallmentStatus
  paid_at: Date | null
  narration: string | null
  is_deleted: boolean
  created_by: string
  created_at: Date
  updated_by: string
  updated_at: Date
}

export interface TaxRate {
  id: string
  rate_percent: number
  type: 'CGST' | 'SGST' | 'IGST' | 'custom'
  label: string
  is_active: boolean
}

export interface Job {
  id: string
  firm_id: string
  party_id: string
  job_no: string
  financial_year: string
  date_received: Date
  site_location: string | null
  status: JobStatus
  quoted_amount_paise: number | null
  is_deleted: boolean
  created_by: string
  created_at: Date
  updated_by: string
  updated_at: Date
}

export interface JobUnit {
  id: string
  display_label: string
  normalized_key: string
  created_at: Date
}

export interface JobBill {
  id: string
  job_id: string
  firm_id: string
  bill_type: JobBillType
  bill_no: string
  financial_year: string
  date: Date
  amount_paise: number
  voucher_id: string
  notes: string | null
  is_deleted: boolean
  created_by: string
  created_at: Date
  updated_by: string
  updated_at: Date
}

export interface JobItem {
  id: string
  job_id: string
  item: string
  unit_id: string | null
  quantity: number
  rate_paise: number | null
  amount_paise: number
  bill_id: string | null
  created_by: string
  created_at: Date
}

export interface JobAdvance {
  id: string
  job_id: string
  amount_paise: number
  date: Date
  voucher_id: string
  transaction_mode: JobAdvanceTransactionMode | null
  transaction_details: string | null
  comments: string | null
  created_by: string
  created_at: Date
  updated_by: string
  updated_at: Date
}

export interface JobComment {
  id: string
  job_id: string
  comment: string
  created_by: string
  created_at: Date
  updated_at: Date | null
}

export interface BillLineItem {
  description: string
  quantity: number
  rate_paise: number
  amount_paise: number       // quantity * rate_paise
  tax_rate_percent: number   // flat percent applied to this line, 0 if none
  cgst_paise: number
  sgst_paise: number
  igst_paise: number
}

export interface BillTaxBreakdownEntry {
  type: 'CGST' | 'SGST' | 'IGST'
  rate_percent: number
  amount_paise: number
}

export interface Bill {
  id: string
  firm_id: string
  party_id: string
  bill_no: string
  vendor_bill_no: string | null
  date: Date
  subtotal_paise: number
  tax_paise: number
  total_paise: number
  tax_type: BillTaxType
  tax_details: BillTaxBreakdownEntry[]
  line_items: BillLineItem[]
  attachment_url: string | null
  is_deleted: boolean
  created_by: string
  created_at: Date
  updated_by: string
  updated_at: Date
}

export interface AuditLog {
  id: string
  entity_name: string
  entity_id: string
  action: AuditAction
  old_value: Record<string, unknown> | null
  new_value: Record<string, unknown> | null
  user_id: string
  created_at: Date
}

// Display helpers
export function paisaToRupees(paise: number): string {
  return (paise / 100).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
}

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100)
}
