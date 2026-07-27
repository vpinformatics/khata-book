# Module Spec — Jobs / Work Orders

## Status: ✅ Complete

---

## Purpose

Digitizes the client's handwritten job/work-order register: every incoming service job (machine repair, PVC pipe work, etc.) is logged on receipt, gets an auto-numbered job entry, accumulates line items over its lifetime, and is billed — once or in several pieces — against a party's ledger. Distinct from the existing [Vendor Bills](04-bills.md) module: that module records *purchases* (money out, no auto-voucher); this module records *sales to customers for job work* (money in, auto-voucher on every bill/advance).

---

## Business Rules

1. Every job belongs to exactly one firm and links to an existing `parties` record — no free-text customer names.
2. **Job numbering:** sequential, per firm, per financial year — same pattern as `voucher_no`. Format: `<financial_year>/<zero-padded-seq>`, e.g. `2025-2026/0001`.
3. **Bill numbering:** two independent sequences, each per firm per financial year:
   - `bill_type = 'gst'` → `INV/<fy-short>/<seq>` e.g. `INV/2627/001`
   - `bill_type = 'cash'` → `INVC/<fy-short>/<seq>` e.g. `INVC/2627/001`
   - GST is **out of scope right now** — `bill_type` exists only to pick the numbering prefix; no tax calculation is attached to either type.
4. **One job → many bills.** A job can be billed once, split across a GST and a cash bill, or billed in several partial bills over time. A bill can never span multiple jobs.
5. **Line items are added incrementally**, any time over the job's life — not all at once, and adding new items is allowed even after the job is fully billed. Each item is either **unbilled** (`bill_id IS NULL`) or attached to a specific bill.
6. **Bill amount is manually entered**, pre-filled from the sum of selected items but editable. A mismatch against the selected items' sum is a **soft warning only**, never a hard block (jobs get re-quoted).
7. **Units are free text but de-duplicated.** A `job_units` lookup table matches on a normalized key so `"PVC"` / `"pvc"` / `"P.V.C"` / `"inch-PVC"` / `"Inch_PVC"` all resolve to one unit, while still allowing any new unit to be typed.
8. **Job-level fixed pricing is independent of itemized billing.** A job may optionally carry a `quoted_amount_paise` (fixed price agreed with the customer), settable with or without items. Advance payments can be recorded against it any time. `Pending = quoted_amount_paise − Σ advances − Σ bill amounts`, computed at display time (not stored).
9. **Every bill and every advance creates a voucher automatically** — unlike Vendor Bills, which deliberately stay separate from the ledger.
10. **Job status** is a plain lifecycle column, not a workflow engine: `received → in_progress → billed → closed`, plus `cancelled`. Changed manually via dropdown; auto-advances to `billed` on the first bill (still overridable). Status never locks out adding new items.
11. **Comments** are a timestamped, append-only, customer-visible log — not the internal `audit_log`.
12. Soft delete only (`is_deleted = true`) on `jobs` and `job_bills` — financial/traceable records.

---

## Database Tables

```sql
CREATE TABLE jobs (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id             UUID NOT NULL REFERENCES firms(id),
  party_id            UUID NOT NULL REFERENCES parties(id),
  job_no              VARCHAR(50) NOT NULL,
  financial_year      VARCHAR(9) NOT NULL,                  -- e.g. '2025-2026'
  date_received       DATE NOT NULL,
  site_location       TEXT,
  status              VARCHAR(20) NOT NULL DEFAULT 'received'
                        CHECK (status IN ('received', 'in_progress', 'billed', 'closed', 'cancelled')),
  quoted_amount_paise BIGINT CHECK (quoted_amount_paise IS NULL OR quoted_amount_paise >= 0),
  is_deleted          BOOLEAN NOT NULL DEFAULT false,
  created_by          VARCHAR(100) NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by          VARCHAR(100) NOT NULL,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (firm_id, financial_year, job_no)
);

CREATE TABLE job_units (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_label  VARCHAR(50) NOT NULL,
  normalized_key VARCHAR(50) NOT NULL UNIQUE,   -- trim → lowercase → collapse [._-] and whitespace
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE job_bills (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id       UUID NOT NULL REFERENCES jobs(id),
  firm_id      UUID NOT NULL REFERENCES firms(id),          -- denormalized from job for the numbering query
  bill_type    VARCHAR(10) NOT NULL CHECK (bill_type IN ('gst', 'cash')),
  bill_no      VARCHAR(50) NOT NULL,
  financial_year VARCHAR(9) NOT NULL,
  date         DATE NOT NULL,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  voucher_id   UUID NOT NULL REFERENCES vouchers(id),
  notes        TEXT,
  is_deleted   BOOLEAN NOT NULL DEFAULT false,
  created_by   VARCHAR(100) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by   VARCHAR(100) NOT NULL,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (firm_id, financial_year, bill_type, bill_no)
);

CREATE TABLE job_items (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id       UUID NOT NULL REFERENCES jobs(id),
  item         TEXT NOT NULL,
  unit_id      UUID REFERENCES job_units(id),                -- nullable: not every item needs a unit
  quantity     NUMERIC(10, 2) NOT NULL DEFAULT 1,
  rate_paise   BIGINT,                                        -- optional, informational only
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  bill_id      UUID REFERENCES job_bills(id),                 -- NULL = unbilled
  created_by   VARCHAR(100) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE job_advances (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id       UUID NOT NULL REFERENCES jobs(id),
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  date         DATE NOT NULL,
  voucher_id   UUID NOT NULL REFERENCES vouchers(id),
  created_by   VARCHAR(100) NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE job_comments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id     UUID NOT NULL REFERENCES jobs(id),
  comment    TEXT NOT NULL,
  created_by VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_jobs_firm_id ON jobs(firm_id);
CREATE INDEX idx_jobs_party_id ON jobs(party_id);
CREATE INDEX idx_job_bills_job_id ON job_bills(job_id);
CREATE INDEX idx_job_items_job_id ON job_items(job_id);
CREATE INDEX idx_job_items_unbilled ON job_items(job_id) WHERE bill_id IS NULL;
CREATE INDEX idx_job_advances_job_id ON job_advances(job_id);
CREATE INDEX idx_job_comments_job_id ON job_comments(job_id);
```

---

## Derived Values (computed, not stored)

```
Unbilled items total (job) = SUM(job_items.amount_paise) WHERE job_id = ? AND bill_id IS NULL
Billed total (job)         = SUM(job_bills.amount_paise) WHERE job_id = ?
Advance received (job)     = SUM(job_advances.amount_paise) WHERE job_id = ?
Pending (job)               = quoted_amount_paise − Advance received − Billed total   -- only shown if quoted_amount_paise is set
```

---

## Numbering Logic

Reuses the exact pattern in `getNextVoucherNo` ([vouchers.repo.ts:52](../../src/lib/db/vouchers.repo.ts)):

```sql
-- Job number (per firm + financial year)
SELECT COALESCE(MAX(CAST(SPLIT_PART(job_no, '/', 2) AS INTEGER)), 0) + 1
FROM jobs WHERE firm_id = $1 AND financial_year = $2

-- Bill number (per firm + financial year + bill_type — independent sequences)
SELECT COALESCE(MAX(CAST(SPLIT_PART(bill_no, '/', 2) AS INTEGER)), 0) + 1
FROM job_bills WHERE firm_id = $1 AND financial_year = $2 AND bill_type = $3
```

`financial_year` is stored in the existing long form (`'2025-2026'`); the bill number's short form (`2627`) is derived at format time by a new small pure util, e.g. `getFinancialYearShortCode('2025-2026') → '2526'` in `src/lib/utils/financial-year.ts`.

---

## Bill/Advance → Voucher Transaction

```ts
// job-bills.service.ts / job-advances.service.ts — same shape as createVoucherWithBalance
async function createJobBill(data) {
  return transaction(async (client) => {
    await client.query('SELECT id FROM firms WHERE id = $1 FOR UPDATE', [data.firm_id])
    const lastBalance = await getLastRunningBalanceForFirmTx(data.firm_id, client)
    const newBalance = lastBalance + data.amount_paise   // credit: money in
    const billNo = await getNextJobBillNo(data.firm_id, data.financial_year, data.bill_type, client)
    const voucher = await createVoucher({ ...creditVoucherFields, running_balance_paise: newBalance }, client)
    const bill = await insertJobBill(client, { ...data, bill_no: billNo, voucher_id: voucher.id })
    await client.query(`UPDATE job_items SET bill_id = $1 WHERE id = ANY($2)`, [bill.id, data.selectedItemIds])
    return bill
  })
}
```

`createJobAdvance` follows the identical shape, minus the item-linking step.

---

## Units Normalization

```ts
// job-units normalization — src/lib/services/job-units.service.ts
function normalizeUnit(input: string): string {
  return input.trim().toLowerCase().replace(/[._-]+/g, ' ').replace(/\s+/g, ' ')
}
```
UI: creatable combobox on the item form — searches `job_units` by `normalized_key`; if no match, offers "+ Add '<typed value>'" to insert a new row inline.

---

## Planned Routes

| Route | Type | Description |
|---|---|---|
| `/jobs` | Server Component | List jobs across **all firms** in one combined table by default (Firm shown as a column/badge, like the Parties list) — firm/status/party are optional filters, not a mandatory partition |
| `/jobs/new` | Server + Client | Header-only new job form (Firm, Party, Date, Site, optional Quoted Total) |
| `/jobs/[id]` | Server + Client | Detail: totals, add item, record advance, comments, bills list, status dropdown |
| `/jobs/[id]/bill/new` | Server + Client | Select unbilled items → create bill (GST/Cash) |

---

## Planned Files

| File | Purpose |
|---|---|
| `src/lib/db/jobs.repo.ts` | SQL: getJobsByFirm, getJobById, createJob, updateJobStatus, getNextJobNo |
| `src/lib/db/job-items.repo.ts` | SQL: getItemsByJob, getUnbilledItemsByJob, createJobItem, attachItemsToBill |
| `src/lib/db/job-bills.repo.ts` | SQL: getBillsByJob, createJobBill, getNextJobBillNo |
| `src/lib/db/job-advances.repo.ts` | SQL: getAdvancesByJob, createJobAdvance |
| `src/lib/db/job-units.repo.ts` | SQL: searchUnits(normalizedKey), createUnit |
| `src/lib/db/job-comments.repo.ts` | SQL: getCommentsByJob, createJobComment |
| `src/lib/services/jobs.service.ts` | createJob, computeJobTotals (unbilled/billed/advance/pending) |
| `src/lib/services/job-bills.service.ts` | createJobBill (transaction + voucher + item linking) |
| `src/lib/services/job-advances.service.ts` | createJobAdvance (transaction + voucher) |
| `src/lib/services/job-units.service.ts` | normalizeUnit, findOrSuggestUnit |
| `src/lib/validators/jobs.schema.ts` | Zod: createJobSchema, jobItemSchema, jobBillSchema, jobAdvanceSchema |
| `src/lib/actions/jobs.actions.ts` | Server Actions: createJobAction, addJobItemAction, updateJobStatusAction |
| `src/lib/actions/job-bills.actions.ts` | Server Actions: createJobBillAction |
| `src/lib/actions/job-advances.actions.ts` | Server Actions: createJobAdvanceAction |
| `src/components/jobs/job-form.tsx` | New job header form (Client) |
| `src/components/jobs/job-item-form.tsx` | Add-item inline form incl. unit combobox (Client) |
| `src/components/jobs/job-bill-form.tsx` | Item checklist + bill amount/type form (Client) |
| `src/components/jobs/job-comments.tsx` | Comment thread (Client) |
| `src/app/(dashboard)/jobs/page.tsx` | List page |
| `src/app/(dashboard)/jobs/new/page.tsx` | New job page |
| `src/app/(dashboard)/jobs/[id]/page.tsx` | Detail page |
| `src/app/(dashboard)/jobs/[id]/bill/new/page.tsx` | New bill page |

---

## Form Fields

### New Job (`/jobs/new`)

| Field | Input Type | Validation | Notes |
|---|---|---|---|
| Firm | select | required UUID | |
| Party | select (searchable) | required UUID | Existing parties only |
| Date Received | date | required | Defaults to today |
| Site Location | text | optional | |
| Quoted Total (₹) | number | optional, ≥ 0 | Fixed-price jobs only |

### Add Item (job detail page, repeatable, any time)

| Field | Input Type | Notes |
|---|---|---|
| Item | text | required — description |
| Unit | creatable combobox | optional, de-duplicated via `job_units` |
| Quantity | number | default 1 |
| Rate (₹) | number | optional, informational only |
| Amount (₹) | number | required — entered directly, may be suggested as qty×rate but not enforced |

### Create Bill (`/jobs/[id]/bill/new`)

| Field | Input Type | Notes |
|---|---|---|
| Items | checkbox list | unbilled items only, defaults to all checked |
| Bill Type | radio | GST / Cash — determines numbering prefix only |
| Date | date | defaults to today |
| Amount (₹) | number | pre-filled from checked items' sum, editable; soft warning on mismatch |
| Notes | textarea | optional |

### Record Advance (inline on job detail)

| Field | Input Type | Notes |
|---|---|---|
| Amount (₹) | number | required, > 0 |
| Date | date | defaults to today |

---

## List Page Columns (`/jobs`)

| Column | Notes |
|---|---|
| Job No | e.g. `2025-2026/0001` |
| Date Received | |
| Party | |
| Firm | Badge |
| Status | Badge |
| Site Location | |
| Unbilled Total | ₹ formatted |
| Actions | View |

---

## Resolved Decisions (2026-07-27)

1. **`job_no` stays long-form** (`2025-2026/0001`), matching `voucher_no` — only `job_bills.bill_no` uses the register's short form (`INV/2627/001`), which is already how the DB table is defined above.
2. **Firm and party are immutable after job creation** — same rule as `parties.firm_id` elsewhere in this codebase. Both render as locked/hidden fields once a job exists.
3. **Closing a job is always a manual, unchecked action.** No hard block if `Pending ≠ 0` when a Quoted Total is set — consistent with the "soft warning, never hard block" philosophy already applied to bill-amount mismatches (rule 6). The job detail page shows a warning banner if closing with `Pending ≠ 0`, but the status change still goes through.
4. **No file/photo attachments in this build.** Text-only, matching the still-unresolved attachment question on the Bills module — can be added later without a breaking schema change (a nullable `attachment_url` column, same pattern as `bills.attachment_url`).
