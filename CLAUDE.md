# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Stack

- **Next.js 16** with App Router (`src/app/`)
- **React 19**, **TypeScript 5**, **Tailwind CSS v4**
- No ESLint configured — TypeScript strict mode is the primary type gate

## Commands

```bash
npm run dev      # Start dev server (localhost:3000)
npm run build    # Production build + generate route types
npm run start    # Run production build
```

## Project Structure

```
src/
  app/
    layout.tsx   # Root layout — fonts, global metadata, <html>/<body>
    page.tsx     # Home route (/)
    globals.css  # Global styles + Tailwind imports
```

New routes go under `src/app/` following the App Router file convention (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`).

## Tailwind v4

This project uses Tailwind CSS v4, configured via `postcss.config.mjs` and `@tailwindcss/postcss`. There is no `tailwind.config.js` — configuration is done in CSS using `@theme` blocks in `globals.css`.

## TypeScript Path Alias

`@/*` maps to `src/*` (configured in `tsconfig.json`). Use this alias for all internal imports.

# CLAUDE.md — Multi-Firm Accounting Web Application

## Role

Act as a senior software engineer and system architect. Prioritize correctness, maintainability, and industry-standard patterns over speed of delivery. Flag any ambiguous business rules, missing requirements, or risky assumptions before implementing them — do not silently guess. This application handles real financial data across multiple registered business firms; accuracy and auditability matter more than feature velocity.

---

## Project Objective

Build a Next.js (App Router, TypeScript) web application to digitize manual bookkeeping (currently handwritten khata/ledger books) for a client who operates **3 MSME-registered business firms**. The system must support party ledgers, day-book voucher entry, installment tracking, vendor billing, GST/dynamic taxation, and **multi-firm turnover-based entry routing**.

---

## Hard Constraints (Non-Negotiable)

- **Database: PostgreSQL.** Use the `pg` (node-postgres) native driver with hand-written, parameterized queries only.
- **No ORM.** No Prisma, Drizzle, TypeORM, Kysely, or query builders that abstract away SQL. Raw SQL only, with a connection pool (`pg.Pool`).
- **All monetary values stored as integers in paise** (₹1 = 100 paise) to avoid floating-point rounding errors. Convert to rupees only at the display layer.
- **Currency is always INR.**
- **Multi-firm architecture is mandatory**, not optional — every financial record belongs to exactly one firm.
- **No direct SQL in route handlers or UI components** — all database access goes through the repository layer.

---

## Core Modules

### 1. Party Ledger (Khata)
- Debit/credit entries per party
- Running balance calculation
- Opening/closing balance per period
- Party statement view (printable)

### 2. Day-book / Voucher Entry
- Date-wise transactions: cash / bank / NEFT
- Auto-updating running balances
- Sequential, gapless voucher numbering **per firm per financial year**

### 3. Installment / Loan Tracking
- Recurring payment schedules (e.g., monthly fixed deduction)
- Due date tracking
- Balance reconciliation against schedule

### 4. Vendor Bills / Invoices
- Item description, rate, quantity/hours, amount
- Applicable tax per line item
- Linked to party ledger
- Optional document/image attachment (scanned bill)

### 5. GST & Dynamic Taxation
- Multiple tax rates: 0%, 5%, 12%, 18%, 28%, and custom
- CGST + SGST vs IGST split (intra-state vs inter-state)
- Tax-inclusive and tax-exclusive entry modes
- Tax summary reports (GSTR-ready format)

### 6. Multi-Firm Management
- Setup/configure firms: name, MSME registration no., address, priority/sequence order
- Each firm tracks its own turnover for the current financial year against a ₹20,00,000 threshold
- **Auto-routing:** new orders/expenses are recorded against the current active firm (per priority sequence); when a firm's turnover approaches/reaches ₹20,00,000, new entries route to the next firm in sequence
- **Manual override:** allow selecting a specific firm for an entry instead of relying solely on auto-routing
- **Forward-only routing:** entries already recorded stay with their original firm — no retroactive reassignment
- Dashboard: turnover per firm, % of threshold used, active firm indicator, configurable threshold warning (e.g., at 90%)

### 7. Reports
- Party ledger statement (printable/exportable)
- Day-book summary
- Outstanding balances
- Firm-wise turnover and totals
- GST summary

---

## Architecture

Layered / N-tier structure:

```
app/                  → Routes & UI (Next.js App Router, server components where possible)
lib/db/                → Repository layer — raw parameterized SQL, one module per entity
lib/services/          → Business logic: balance calculation, ledger reconciliation,
                          tax computation, firm-turnover tracking & auto-routing
lib/validators/        → zod schemas — validate before data reaches the service layer
types/                 → Shared TypeScript interfaces/DTOs
```

**Flow:** UI / API route / Server Action → `lib/services/` → `lib/db/` (SQL) → PostgreSQL

- Repository layer (`lib/db/`) contains **only** data access — no business logic.
- Service layer (`lib/services/`) contains **all** business rules — no direct SQL.
- Every entity validated via zod **before** reaching the service layer.

---

## Database Schema — Required Tables (minimum)

- `firms` — id, name, msme_reg_no, address, priority_sequence, financial_year_turnover_paise, threshold_paise, status
- `parties` — id, firm_id, name, contact, opening_balance_paise
- `vouchers` — id, firm_id, party_id, voucher_no, date, type (cash/bank/neft), debit/credit, amount_paise, running_balance_paise
- `installments` — id, firm_id, party_id, schedule details, due_date, amount_paise, status
- `bills` — id, firm_id, party_id, bill_no, vendor_bill_no, date, item lines, tax details, attachment_url
- `tax_rates` — id, rate_percent, type (CGST/SGST/IGST/custom)
- `audit_log` — id, entity_name, entity_id, action (create/update/delete), old_value, new_value, user_id, timestamp

**Every financial table must include:** `created_by`, `created_at`, `updated_by`, `updated_at`.

**PostgreSQL conventions to follow:**
- Use `BIGINT`/`NUMERIC` appropriately — but since money is stored as integer paise, use `BIGINT` for all `_paise` columns, not `NUMERIC`/`DECIMAL` (avoids float drift entirely).
- Use `UUID` (via `gen_random_uuid()`, `pgcrypto`/`pgcrypto` extension or `uuid-ossp`) or `BIGSERIAL` for primary keys — pick one convention and use it consistently across all tables.
- Use `TIMESTAMPTZ` (not plain `TIMESTAMP`) for all date/time columns to avoid timezone ambiguity.
- Enforce referential integrity with `FOREIGN KEY` constraints (e.g., `vouchers.firm_id → firms.id`) — do not rely on application-level checks alone.
- Use `CHECK` constraints where useful (e.g., tax rate between 0–100, amount_paise >= 0 where negative values shouldn't be allowed).
- Write schema as versioned SQL migration files (e.g., using `node-pg-migrate` or plain numbered `.sql` files) — no ORM-driven schema sync.

---

## Additional Required Behavior

- **Audit trail:** every create/update/delete on financial data (vouchers, bills, ledger entries, firm turnover changes) must be logged in `audit_log`. Prefer soft-deletes over hard deletes on financial records.
- **Financial year:** April 1 – March 31 (India standard). Firm turnover resets each FY. *(Confirm with client: does priority/sequence order also reset each FY, or carry over?)*
- **Turnover definition for ₹20L threshold:** *(Confirm with client: gross sales only, or sales + other income? Inclusive or exclusive of tax?)* — this must be made explicit in `lib/services/` before implementing auto-routing logic.
- **Concurrency:** use DB-level transactions/locking when writing vouchers that affect running balances, to prevent race conditions from simultaneous entries.
- **Export:** reports must be exportable as PDF (ledger statements, bills) and CSV (raw data).
- **Backups:** scheduled database backups — this system replaces physical books; data loss is not an acceptable failure mode.
- **Access control:** *(Confirm with client: single user only, or will staff/accountant also enter data? If multiple users, implement role-based permissions — e.g., staff cannot edit closed/finalized vouchers.)*

---

## Open Questions (must be resolved before or flagged during implementation)

1. Does the firm priority/sequence reset at the start of each new financial year, or carry over?
2. What counts toward the ₹20L turnover threshold — gross sales only, or sales + other income? Tax-inclusive or exclusive?
3. Is this single-user (client only) or multi-user (staff/accountant access)? Determines whether role-based permissions are needed at launch.
4. Should vendor bill images/PDFs be stored locally, or via cloud object storage (S3-compatible)?

---

## Priorities (in order)

1. Correctness of running balances and reconciliation
2. Correctness of tax calculations
3. Correctness of firm-turnover tracking and routing
4. Auditability (nothing silently overwritten or lost)
5. Usability / UI polish
6. Additional features

This system replaces a manual ledger handling real money across multiple registered firms — accuracy and traceability take priority over speed or extra features.
