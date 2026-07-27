# Module Spec — Reports

## Status: 🔲 Not yet built

---

## Purpose

Provide the client with printable and exportable summaries of financial activity. Reports cover party ledger statements, day-book summaries, outstanding balances, firm-wise turnover, and GST summaries.

---

## Planned Reports

### 1. Party Ledger Statement

**Route:** `/reports/party-ledger?party_id=&from=&to=`

Shows all transactions for one party between two dates:

| Column | Notes |
|---|---|
| Date | |
| Voucher No | |
| Narration | |
| Debit (₹) | Amount paid to party |
| Credit (₹) | Amount received from party |
| Balance (₹) | Running balance |

- Opening balance row at top (balance at `from` date)
- Closing balance row at bottom
- Printable: full-page layout, logo/firm header, no sidebar
- Exportable as PDF

---

### 2. Day Book Summary

**Route:** `/reports/day-book?firm_id=&from=&to=&type=`

All vouchers for a firm in a date range, grouped by date:

| Column | Notes |
|---|---|
| Date | Group header |
| Voucher No | |
| Party | |
| Type | Cash/Bank/NEFT badge |
| Debit | |
| Credit | |
| Running Balance | |

- Filter by type (cash/bank/neft)
- Daily subtotals
- Exportable as CSV

---

### 3. Outstanding Balances

**Route:** `/reports/outstanding?firm_id=`

Per-party summary of current balance (opening balance + all transactions):

| Column | Notes |
|---|---|
| Party | |
| Firm | |
| Opening Balance | |
| Total Debit | |
| Total Credit | |
| Closing Balance | |

- Highlights parties with overdue installments
- Sortable by balance (highest outstanding first)
- Exportable as CSV

---

### 4. Firm-Wise Turnover

**Route:** `/reports/turnover?financial_year=`

Per-firm summary for the selected financial year:

| Column | Notes |
|---|---|
| Firm | |
| Priority | |
| Total Turnover (₹) | Sum of credit vouchers (definition TBD with client) |
| Threshold (₹) | |
| % Used | Progress bar |
| Status | Active / Threshold reached |

- Comparison across all firms
- Historical by financial year (not just current)

---

### 5. GST Summary

**Route:** `/reports/gst?firm_id=&from=&to=`

Summary of tax amounts from bills:

| Column | Notes |
|---|---|
| Tax Rate | 5%, 12%, 18%, 28% |
| Taxable Amount | |
| CGST | |
| SGST | |
| IGST | |
| Total Tax | |

- Grouped by tax rate
- Date range filter
- GSTR-format grouping (output tax vs input tax — TBD)
- Exportable as CSV

---

## Outstanding Installments Report

**Route:** `/reports/installments?firm_id=&status=overdue`

List of overdue and pending installments:

| Column | Notes |
|---|---|
| Due Date | Sorted ascending |
| Party | |
| Description | |
| Amount | |
| Days Overdue | `today - due_date` |
| Status | Overdue / Pending |

---

## Planned Files

| File | Purpose |
|---|---|
| `src/lib/db/reports.repo.ts` | SQL: getPartyLedger, getDayBook, getOutstandingBalances, getGSTSummary, getFirmTurnover |
| `src/lib/services/reports.service.ts` | Aggregation: compute opening/closing balances, running totals |
| `src/app/(dashboard)/reports/page.tsx` | Reports landing — links to each report type |
| `src/app/(dashboard)/reports/party-ledger/page.tsx` | Party ledger report |
| `src/app/(dashboard)/reports/day-book/page.tsx` | Day book report |
| `src/app/(dashboard)/reports/outstanding/page.tsx` | Outstanding balances |
| `src/app/(dashboard)/reports/turnover/page.tsx` | Firm turnover report |
| `src/app/(dashboard)/reports/gst/page.tsx` | GST summary report |
| `src/components/reports/print-layout.tsx` | Printable wrapper (hides sidebar/nav for `@media print`) |
| `src/lib/utils/export.ts` | CSV serializer: `arrayToCsv(headers, rows)` |

---

## Export Strategy

### PDF
Use browser `window.print()` with `@media print` CSS — no server-side PDF library needed initially.
- `print-layout.tsx` wraps report content, hides nav, applies print-specific styles
- User triggers via "Print / Save as PDF" button

### CSV
Server Action or Route Handler returns CSV string with `Content-Disposition: attachment` header.

```ts
// src/lib/utils/export.ts
export function arrayToCsv(headers: string[], rows: string[][]): string {
  return [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n')
}
```

---

## Common Report Patterns

All reports share:
1. **Filter bar** (date range, firm selector, party selector where applicable) — pure HTML form, Server Component
2. **Summary cards** (totals) at top
3. **Data table** with consistent column widths
4. **Export buttons** (Print PDF, Download CSV)
5. **Empty state** when no data matches filters

---

## Open Questions (must resolve before building)

1. **Turnover definition:** what counts toward GST turnover — all voucher credits, or only bills/sales?
2. **GSTR format:** does client need GSTR-1/GSTR-2 structured output, or just a summary table?
3. **Cross-firm reports:** should outstanding balances and day book be viewable across all firms simultaneously?
4. **Historical financial years:** are reports needed for past years, or only current FY?
5. **PDF library:** if browser print is insufficient (e.g. multi-page with headers on each page), will need `@react-pdf/renderer` or similar — confirm requirements
