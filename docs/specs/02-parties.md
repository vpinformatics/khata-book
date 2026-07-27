# Module Spec — Parties

## Status: ✅ Complete

---

## Purpose

A party is any person or business that any of the 3 firms transacts with — customers, suppliers, vendors, employees. A party is a **global** record, reusable across all firms (the same real-world customer can transact with any/all of them without being re-entered). Opening balance and running ledger are tracked separately per firm, since each firm keeps its own legally separate books.

---

## Business Rules

1. A party is global — not owned by any single firm. It can be used in vouchers/jobs for any firm.
2. Opening balance is per `(party, firm)` pair, stored in `party_firm_balances` — a party can owe one firm and be owed by another simultaneously.
   - Positive: party owes the firm
   - Negative: firm owes the party
3. Parties are never hard-deleted — soft delete if needed in future.
4. Party name uniqueness is not enforced at the DB level (app-level convention only, not currently checked in code).
5. A party can have multiple vouchers, bills, jobs, and installments linked to it, across any number of firms.

---

## Database Tables

```sql
CREATE TABLE parties (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                  VARCHAR(200) NOT NULL,
  contact               VARCHAR(100),
  created_by            VARCHAR(100) NOT NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by            VARCHAR(100) NOT NULL,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE party_firm_balances (
  party_id              UUID NOT NULL REFERENCES parties(id),
  firm_id               UUID NOT NULL REFERENCES firms(id),
  opening_balance_paise BIGINT NOT NULL DEFAULT 0,
  updated_by            VARCHAR(100) NOT NULL,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  PRIMARY KEY (party_id, firm_id)
);
```

`migrations/008_make_parties_global.sql` backfilled this from the original per-firm `parties.firm_id`/`opening_balance_paise` columns before dropping them — see that file for the exact migration.

---

## Routes

| Route | Type | Description |
|---|---|---|
| `/parties` | Server Component | List all parties (global — one row per party, not per firm) |
| `/parties/new` | Server + Client | Add party form — Name + Contact only |
| `/parties/[id]/edit` | Server + Client | Edit party details + manage per-firm opening balances |

---

## Files

| File | Purpose |
|---|---|
| `src/lib/db/parties.repo.ts` | SQL: getAllParties, getPartyById, createParty, updateParty |
| `src/lib/db/party-firm-balances.repo.ts` | SQL: getBalancesForParty, upsertOpeningBalance |
| `src/lib/validators/parties.schema.ts` | Zod: createPartySchema, updatePartySchema, setOpeningBalanceSchema |
| `src/lib/actions/parties.actions.ts` | Server Actions: createPartyAction, updatePartyAction, setPartyOpeningBalanceAction |
| `src/components/parties/party-form.tsx` | Reusable form (Client Component) — Name + Contact |
| `src/components/parties/party-firm-balances.tsx` | Per-firm opening balance editor (Client Component) |
| `src/app/(dashboard)/parties/page.tsx` | List page |
| `src/app/(dashboard)/parties/new/page.tsx` | New party page |
| `src/app/(dashboard)/parties/[id]/edit/page.tsx` | Edit party page |

---

## Form Fields

### Party (`party-form.tsx`)

| Field | Input Type | Validation | Notes |
|---|---|---|---|
| Party Name | text | required, max 200 | |
| Contact / Phone | text | optional, max 100 | |

### Opening Balance by Firm (`party-firm-balances.tsx`, on the edit page only)

| Field | Input Type | Notes |
|---|---|---|
| Firm | select | only firms without an existing balance row are offered when adding a new one |
| Opening Balance (₹) | number | Negative = firm owes party. Stored as paise. One row per firm, added/edited independently |

---

## List Page Columns

| Column | Notes |
|---|---|
| Party Name | Bold |
| Contact | Phone / email |
| Actions | Edit link |

---

## Voucher/Job Integration

`vouchers` and (per [08-jobs.md](08-jobs.md)) `jobs`/`job_bills`/`job_advances` each carry their own `firm_id` and `party_id` independently — a party's involvement with a given firm is entirely expressed through those records plus its `party_firm_balances` row for that firm, never through the party record itself. This is why making parties global required no change to any of those tables.

---

## Planned: Party Ledger / Statement

Future route: `/parties/[id]/ledger?firm_id=`
- Shows all vouchers for the party **within a selected firm**
- Running balance = that firm's opening balance (from `party_firm_balances`) + signed sum of that firm's vouchers for the party
- Printable view

---

## Audit Trail

Every create/update writes to `audit_log`:
- `entity_name`: `'parties'` (party record changes) or `'party_firm_balances'` (opening balance changes, `entity_id` = `<party_id>:<firm_id>`)
- `action`: `'create'` | `'update'`

---

## Error Handling

| Error | Handling |
|---|---|
| Party not found on edit | Returns `{ message: 'Party not found.' }` |
| Other DB errors | Logged + re-thrown to error boundary |
