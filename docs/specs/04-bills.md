# Module Spec — Vendor Bills / Invoices

## Status: ✅ Complete

---

## Purpose

Records vendor invoices and purchase bills with line-item detail and applicable GST. Each bill belongs to exactly one firm and one party. Distinct from [Jobs](08-jobs.md)'s `job_bills`: this module records *purchases* (money out) and deliberately does **not** touch the ledger or firm turnover — those are sales-side concerns.

---

## Business Rules

1. Every bill belongs to exactly one firm and one party — both locked once the bill exists (same pattern as Jobs).
2. Bills have a sequential `bill_no` per firm: `BILL/0001`, `BILL/0002`, … — **not** financial-year-scoped (unlike `voucher_no`/`job_no`), matching the actual applied schema (no `financial_year` column on `bills`).
3. `vendor_bill_no` is the vendor's own invoice number — free text, optional, for reference only.
4. Line items and the tax breakdown are stored as JSONB (`line_items`, `tax_details`) — a snapshot at save time, not live references to `tax_rates` rows, so a bill's numbers never shift if `tax_rates` changes later.
5. Tax is bill-level and mutually exclusive: `tax_type` = `CGST_SGST` (intra-state), `IGST` (inter-state), or `none`. Every line item is taxed at the same type, each at its own flat `tax_rate_percent`.
6. `tax_rates` (seeded in migration 005) is a UI convenience only — a picker of standard percentages (CGST/SGST rows are stored as their half-rate, e.g. 9+9 for an 18% total; IGST rows store the full rate). The bill itself stores computed percentages and amounts directly.
7. **Editing is unrestricted** — full edit of any field (including line items and tax type) at any time, no time window. Unlike vouchers, a bill has nothing that cascades from it (no running balance, no auto-created voucher), so there's no correctness risk in allowing free edits — this was the one open question in the original spec draft, resolved this way for that reason.
8. A bill does **not** automatically create a voucher, and does **not** update `firms.financial_year_turnover_paise` — turnover is sales-only (job bills), and payment is recorded manually and separately if/when it happens.
9. Soft delete only (`is_deleted = true`).
10. Attachments: a plain `attachment_url` text field (path or URL), no file upload UI in this build — matches the "local filesystem, decide later" resolution in CLAUDE.md. Pasting a path after saving a file elsewhere is enough for now.

---

## Database Table (as actually applied — migrations 006 + 012)

```sql
CREATE TABLE bills (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id         UUID NOT NULL REFERENCES firms(id),
  party_id        UUID NOT NULL REFERENCES parties(id),
  bill_no         VARCHAR(50) NOT NULL,
  vendor_bill_no  VARCHAR(50),
  date            DATE NOT NULL,
  subtotal_paise  BIGINT NOT NULL CHECK (subtotal_paise >= 0),
  tax_paise       BIGINT NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
  total_paise     BIGINT NOT NULL CHECK (total_paise >= 0),
  tax_type        VARCHAR(10) NOT NULL DEFAULT 'none' CHECK (tax_type IN ('CGST_SGST', 'IGST', 'none')),  -- added in 012
  tax_details     JSONB,          -- array of { type, rate_percent, amount_paise } rolled up across lines
  line_items      JSONB NOT NULL, -- array of { description, quantity, rate_paise, amount_paise, tax_rate_percent, cgst_paise, sgst_paise, igst_paise }
  attachment_url  TEXT,
  is_deleted      BOOLEAN NOT NULL DEFAULT false,
  created_by      VARCHAR(100) NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by      VARCHAR(100) NOT NULL,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (firm_id, bill_no)
);
```

`tax_rates` (migration 005, already seeded with CGST/SGST half-rates + IGST full rates) is unchanged.

---

## Tax Calculation Logic ([bills.service.ts](../../src/lib/services/bills.service.ts))

```
// Per line item:
amount_paise = round(quantity * rate_paise)
tax_amount_paise = round(amount_paise * (tax_rate_percent / 100))
if tax_type === 'CGST_SGST': cgst_paise = round(tax_amount/2), sgst_paise = tax_amount - cgst_paise, igst_paise = 0
if tax_type === 'IGST':      igst_paise = tax_amount, cgst_paise = sgst_paise = 0
if tax_type === 'none':      all three = 0

// Bill totals:
subtotal_paise = sum(line.amount_paise)
tax_paise       = sum(line.cgst + line.sgst + line.igst)
total_paise     = subtotal_paise + tax_paise
tax_details     = rollup by (type, rate) across all lines — CGST/SGST rate reported as
                  tax_rate_percent / 2 (the actual component rate), IGST at the full rate
```

---

## Routes

| Route | Type | Description |
|---|---|---|
| `/bills` | Server Component | List all bills, firm badge shown, all firms combined |
| `/bills/new` | Server + Client | New bill, dynamic line-item table, live totals preview |
| `/bills/[id]` | Server Component | View bill (line items, tax breakdown, totals) |
| `/bills/[id]/edit` | Server + Client | Edit bill (firm/party locked, everything else editable) |

---

## Files

| File | Purpose |
|---|---|
| `src/lib/db/bills.repo.ts` | SQL: getAllBillsWithParty, getBillById, createBill, updateBill, softDeleteBill, getNextBillNo |
| `src/lib/db/tax-rates.repo.ts` | SQL: getAllActiveTaxRates |
| `src/lib/services/bills.service.ts` | createBillWithTotals, updateBillWithTotals — tax calc + numbering |
| `src/lib/validators/bills.schema.ts` | Zod: createBillSchema, updateBillSchema, lineItemInputSchema |
| `src/lib/actions/bills.actions.ts` | Server Actions: createBillAction, updateBillAction, deleteBillAction |
| `src/components/bills/bill-form.tsx` | Dynamic line-item editor + live tax/totals preview (Client) |
| `src/components/bills/delete-bill-button.tsx` | Soft-delete with confirm (Client) |
| `src/app/(dashboard)/bills/page.tsx` | List page |
| `src/app/(dashboard)/bills/new/page.tsx` | New bill page |
| `src/app/(dashboard)/bills/[id]/page.tsx` | View/print bill |
| `src/app/(dashboard)/bills/[id]/edit/page.tsx` | Edit bill |

---

## Form Fields

### Bill Header

| Field | Input Type | Validation | Notes |
|---|---|---|---|
| Firm | select | required UUID, locked after creation | Defaults to first active firm (no turnover auto-routing — a purchase belongs to whichever firm actually bought it, not whichever has threshold headroom) |
| Party | select, locked after creation | required UUID | |
| Vendor Bill No | text | optional | Supplier's own reference |
| Bill Date | date | required | |
| Tax Type | radio | None / CGST+SGST / IGST | |
| Attachment URL | text | optional | Path/URL, no upload widget in this build |

### Line Items (repeating, add/remove rows)

| Field | Input Type | Notes |
|---|---|---|
| Description | text | required |
| Quantity | number | default 1 |
| Rate (₹) | number | per unit |
| Tax % | number, with datalist suggestions from `tax_rates` | disabled when Tax Type = None |
| Amount | computed, live | qty × rate + tax, display only |

---

## List Page Columns

| Column | Notes |
|---|---|
| Date | Sorted descending |
| Bill No | Firm-scoped sequential, `BILL/0001` |
| Vendor Bill No | Supplier reference (if set) |
| Party | Name |
| Firm | Badge |
| Subtotal / Tax / Total | ₹ formatted |
| Actions | View, soft-delete |
