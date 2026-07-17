// All monetary values are stored in paise (₹1 = 100 paise)
// Convert to rupees only at the display layer

export type VoucherType = 'cash' | 'bank' | 'neft'
export type EntryType = 'debit' | 'credit'
export type FirmStatus = 'active' | 'inactive'
export type InstallmentStatus = 'pending' | 'paid' | 'overdue'
export type AuditAction = 'create' | 'update' | 'delete'

export interface Firm {
  id: string
  name: string
  msme_reg_no: string | null
  address: string | null
  priority_sequence: number
  financial_year_turnover_paise: number
  threshold_paise: number
  status: FirmStatus
  created_at: Date
  updated_at: Date
}

export interface Party {
  id: string
  firm_id: string
  name: string
  contact: string | null
  opening_balance_paise: number
  created_by: string
  created_at: Date
  updated_by: string
  updated_at: Date
}

export interface Voucher {
  id: string
  firm_id: string
  party_id: string | null
  voucher_no: string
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
