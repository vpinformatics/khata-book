# Architecture Overview

## System Purpose

Web application to digitize manual bookkeeping (handwritten khata/ledger books) for a client operating 3 MSME-registered business firms. Handles party ledgers, day-book voucher entry, installment tracking, vendor billing, GST taxation, and multi-firm turnover-based entry routing.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 5 (strict mode) |
| UI | React 19 + shadcn/ui (Base UI variant) |
| Styling | Tailwind CSS v4 |
| Database | PostgreSQL (pg / node-postgres) |
| Validation | Zod |
| Logging | Custom file logger (NDJSON) |

---

## Layered Architecture

```
┌─────────────────────────────────────────────┐
│  UI Layer (React Server Components)          │
│  src/app/(dashboard)/**                      │
│  - Fetches data directly from repo/service   │
│  - Passes Server Actions to Client forms     │
└───────────────┬─────────────────────────────┘
                │ Server Actions
┌───────────────▼─────────────────────────────┐
│  Action Layer  src/lib/actions/              │
│  - Parses FormData                           │
│  - Validates with Zod                        │
│  - Calls service/repo                        │
│  - Logs request/response/errors              │
│  - Writes audit trail                        │
│  - revalidatePath + redirect                 │
└───────────────┬─────────────────────────────┘
                │
┌───────────────▼─────────────────────────────┐
│  Service Layer  src/lib/services/            │
│  - All business logic                        │
│  - Balance calculation                       │
│  - Turnover tracking & firm auto-routing     │
│  - Tax computation                           │
│  - No direct SQL                             │
└───────────────┬─────────────────────────────┘
                │
┌───────────────▼─────────────────────────────┐
│  Repository Layer  src/lib/db/               │
│  - Raw parameterized SQL only                │
│  - No business logic                         │
│  - One file per entity                       │
└───────────────┬─────────────────────────────┘
                │
┌───────────────▼─────────────────────────────┐
│  PostgreSQL Database                         │
│  - UUID primary keys (gen_random_uuid())     │
│  - BIGINT for all _paise columns             │
│  - TIMESTAMPTZ for all timestamps            │
│  - FK constraints + CHECK constraints        │
└─────────────────────────────────────────────┘
```

---

## Database Tables

| Table | Purpose | Key Columns |
|---|---|---|
| `firms` | Business firms | id, name, msme_reg_no, priority_sequence, financial_year_turnover_paise, threshold_paise, status |
| `parties` | Party ledger accounts | id, firm_id, name, contact, opening_balance_paise |
| `vouchers` | Day-book entries | id, firm_id, party_id, voucher_no, financial_year, date, type, entry_type, amount_paise, running_balance_paise |
| `installments` | Recurring payments | id, firm_id, party_id, amount_paise, due_date, status, paid_at |
| `bills` | Vendor invoices | id, firm_id, party_id, bill_no, vendor_bill_no, date, subtotal_paise, tax_paise, total_paise, line_items (JSONB) |
| `tax_rates` | GST/tax definitions | id, rate_percent, type (CGST/SGST/IGST/custom), label |
| `audit_log` | Full audit trail | id, entity_name, entity_id, action, old_value (JSONB), new_value (JSONB), user_id |

All financial tables include: `created_by`, `created_at`, `updated_by`, `updated_at`.  
All financial records use soft-deletes (`is_deleted`) — never hard delete.

---

## Money Convention

All monetary values stored as **integers in paise** (₹1 = 100 paise).

```
₹20,00,000  =  200,000,000 paise  (₹20 lakh threshold)
₹1,000      =  100,000 paise
```

Convert to rupees only at the display layer using `paisaToRupees()` from `src/types/index.ts`.  
Use `rupeesToPaise()` to convert form inputs before storing.

---

## Multi-Firm Routing Logic

Firms have a `priority_sequence` (1, 2, 3…). The system routes new entries to the **lowest-priority active firm that has not yet reached its turnover threshold** (default ₹20L).

- **Auto-routing:** system selects the current active firm automatically
- **Manual override:** user can select a specific firm when entering data
- **Forward-only:** entries stay with their original firm — no retroactive reassignment
- **Warning at 90%:** dashboard shows alert when a firm is near its threshold
- **Threshold reached:** entries route to next firm in sequence

---

## Request Lifecycle

```
Browser → proxy.ts (assigns x-request-id UUID)
        → Next.js Server Component (reads data server-side)
        → User submits form
        → Server Action (logs payload, validates, calls repo, logs result)
        → DB (query logged if slow >500ms or on error)
        → revalidatePath + redirect
        → Browser (updated page)
        → logs/app-YYYY-MM-DD.log (NDJSON line written)
```

---

## Error Handling

| Layer | How errors are handled |
|---|---|
| Zod validation | `safeParse` — return `{ errors }` to form, never throw |
| DB unique violation | Caught by action, mapped to field-level error message |
| Other DB errors | Logged via logger, re-thrown to error boundary |
| React error boundary | `src/app/(dashboard)/error.tsx` — shows friendly UI with error ref |
| Global boundary | `src/app/error.tsx` — catches top-level crashes |
| Log viewer | `/admin/logs` — filter/search all logged events |

---

## Financial Year

April 1 – March 31 (India standard).  
String format: `"2025-2026"`.  
`getCurrentFinancialYear()` in `src/lib/utils/financial-year.ts` — pure util, safe for client components.
