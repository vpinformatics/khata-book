# Module Spec — Day Book / Vouchers

## Status: 🔲 Not yet built (stub page only)

---

## Purpose

The day book is the primary entry point for all financial transactions. Every cash, bank, or NEFT transaction is recorded as a voucher. Vouchers maintain a sequential, gapless voucher number per firm per financial year and auto-update the running balance.

---

## Business Rules

1. **Voucher numbering:** sequential, gapless, per firm per financial year (e.g. `2025-2026/001`, `2025-2026/002`)
2. **Types:** `cash`, `bank`, `neft`
3. **Entry types:** `debit` (money out / receivable), `credit` (money in / payable)
4. **Running balance:** auto-calculated and stored. Must use DB-level transaction with `FOR UPDATE` lock on the firm row to prevent race conditions
5. **Soft delete only** — `is_deleted = true`. Deleted vouchers must NOT affect running balance of subsequent entries (requires recalculation)
6. **Turnover update:** when a voucher is created, update `firms.financial_year_turnover_paise` (define with client what counts — see open questions)
7. **Party is optional** — some vouchers are general (e.g. bank charges) without a linked party
8. **Editing restrictions:** only narration and date can be edited after creation — amount and type are immutable (contact client to confirm)
9. **Financial year isolation:** vouchers are scoped to a financial year. Querying across years must be explicit

---

## Database Table

```sql
CREATE TABLE vouchers (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id               UUID NOT NULL REFERENCES firms(id),
  party_id              UUID REFERENCES parties(id),   -- nullable
  voucher_no            VARCHAR(50) NOT NULL,
  financial_year        VARCHAR(9) NOT NULL,            -- e.g. '2025-2026'
  date                  DATE NOT NULL,
  type                  VARCHAR(10) NOT NULL CHECK (type IN ('cash', 'bank', 'neft')),
  entry_type            VARCHAR(10) NOT NULL CHECK (entry_type IN ('debit', 'credit')),
  amount_paise          BIGINT NOT NULL CHECK (amount_paise > 0),
  running_balance_paise BIGINT NOT NULL,
  narration             TEXT,
  is_deleted            BOOLEAN NOT NULL DEFAULT false,
  created_by            VARCHAR(100) NOT NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by            VARCHAR(100) NOT NULL,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (firm_id, financial_year, voucher_no)
);
```

---

## Planned Routes

| Route | Type | Description |
|---|---|---|
| `/vouchers` | Server Component | Day-book list — date-wise entries with running balance |
| `/vouchers/new` | Server + Client | New voucher entry form |
| `/vouchers/[id]` | Server Component | View single voucher detail |

---

## Planned Files

| File | Purpose |
|---|---|
| `src/lib/db/vouchers.repo.ts` | SQL: getVouchersByFirm, getVoucherById, createVoucherWithBalance, getNextVoucherNo |
| `src/lib/services/vouchers.service.ts` | Business logic: createVoucherWithBalance (transaction + lock), balance recalculation |
| `src/lib/validators/vouchers.schema.ts` | Zod: createVoucherSchema |
| `src/lib/actions/vouchers.actions.ts` | Server Actions: createVoucherAction |
| `src/components/vouchers/voucher-form.tsx` | Reusable form (Client Component) |
| `src/app/(dashboard)/vouchers/page.tsx` | Day-book list |
| `src/app/(dashboard)/vouchers/new/page.tsx` | New voucher page |

---

## Form Fields (Planned)

| Field | Input Type | Validation | Notes |
|---|---|---|---|
| Firm | select | required | Auto-selects active firm; manual override allowed |
| Party | select (optional) | optional UUID | Searchable dropdown |
| Date | date | required | Defaults to today |
| Type | select | cash / bank / neft | |
| Entry Type | radio/select | debit / credit | |
| Amount (₹) | number | > 0 | Stored as paise |
| Narration | textarea | optional | Description of transaction |

---

## Voucher Numbering Logic

```sql
-- Get next voucher number for firm + financial year
SELECT COALESCE(MAX(CAST(SPLIT_PART(voucher_no, '/', 2) AS INTEGER)), 0) + 1
FROM vouchers
WHERE firm_id = $1
  AND financial_year = $2
  AND is_deleted = false
FOR UPDATE  -- lock to prevent race condition
```

Format: `<financial_year>/<zero-padded-seq>` e.g. `2025-2026/001`

---

## Balance Calculation (Transaction with Lock)

```ts
// In vouchers.service.ts — must use DB transaction
async function createVoucherWithBalance(data) {
  return transaction(async (client) => {
    // 1. Lock firm row to prevent concurrent writes
    await client.query('SELECT id FROM firms WHERE id = $1 FOR UPDATE', [data.firm_id])

    // 2. Get last running balance for this firm/party
    const lastBalance = await getLastRunningBalance(client, data.firm_id, data.party_id)

    // 3. Calculate new running balance
    const newBalance = data.entry_type === 'credit'
      ? lastBalance + data.amount_paise
      : lastBalance - data.amount_paise

    // 4. Get next voucher number
    const voucherNo = await getNextVoucherNo(client, data.firm_id, data.financial_year)

    // 5. Insert voucher
    const voucher = await insertVoucher(client, { ...data, voucher_no: voucherNo, running_balance_paise: newBalance })

    // 6. Update firm turnover
    await updateFirmTurnover(data.firm_id, data.amount_paise, client)

    return voucher
  })
}
```

---

## List Page (Day Book View)

Columns:
- Date
- Voucher No
- Party (if linked)
- Type (Cash/Bank/NEFT badge)
- Debit Amount
- Credit Amount
- Running Balance
- Narration
- Actions (View, soft-delete)

Filter options:
- By firm
- By date range
- By type (cash/bank/neft)
- By party

---

## Resolved Decisions (2026-07-17)

1. **Turnover = bills only.** Vouchers do NOT update `firms.financial_year_turnover_paise`. Only creating bills triggers that. Vouchers are cash-flow records, not turnover records.
2. **Edit window: 6 hours.** All fields editable within 6 hours of creation. After 6 hours, only `date` and `narration` can be changed. Implemented via `isWithinEditWindow(createdAt)` in `vouchers.service.ts`.
3. **Running balance: per firm.** Single running balance for the entire firm's day book (not per-party). `credit` (money IN) → balance increases. `debit` (money OUT) → balance decreases.
4. **Delete recalculation: yes.** When a voucher is soft-deleted, all subsequent vouchers for the same firm have their `running_balance_paise` adjusted atomically inside a DB transaction.
5. **Recalculation mechanism: full recompute, not delta-shift (2026-07-27).** A live smoke test caught that editing a voucher's amount within the edit window updated `amount_paise` but left `running_balance_paise` stale for that voucher and everything after it — a delta-shift also can't correctly handle a `date` edit that reorders the ledger. Fixed by replacing the old delta-based `recalculateRunningBalancesAfter` with `recalculateRunningBalancesForFirm` ([vouchers.repo.ts](../../src/lib/db/vouchers.repo.ts)), a single SQL window-function pass that recomputes every active voucher's running balance for the firm from scratch, in `(date, created_at)` order. Both `updateVoucherInWindow` (any field, not just amount) and `softDeleteAndRecalculate` now call it inside the same firm-locked transaction used for balance updates.
