# Module Spec — Firms

## Status: ✅ Complete

---

## Purpose

Firms are the top-level entity. Every financial record (voucher, bill, party, installment) belongs to exactly one firm. The system supports up to N firms (client currently has 3) with turnover-based auto-routing.

---

## Business Rules

1. Each firm has a unique `priority_sequence` (1 = highest priority, receives entries first)
2. Each firm tracks its own turnover for the current financial year
3. Default threshold: ₹20,00,000 (configurable per firm)
4. When a firm's turnover reaches the threshold, new entries auto-route to the next firm in sequence
5. Warning shown at 90% of threshold (configurable in service layer)
6. Firm status: `active` or `inactive` — inactive firms are skipped during auto-routing
7. Firms are never deleted — only deactivated

---

## Database Table

```sql
CREATE TABLE firms (
  id                            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                          VARCHAR(200) NOT NULL,
  msme_reg_no                   VARCHAR(50),
  address                       TEXT,
  priority_sequence             INTEGER NOT NULL UNIQUE,
  financial_year_turnover_paise BIGINT NOT NULL DEFAULT 0 CHECK (financial_year_turnover_paise >= 0),
  threshold_paise               BIGINT NOT NULL DEFAULT 2000000 CHECK (threshold_paise > 0),
  status                        VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Note:** `threshold_paise` default is `2000000` paise = ₹20,000 (NOT ₹20 lakh). The application layer sets the correct default of `200000000` paise (₹20,00,000) when creating firms.

---

## Routes

| Route | Type | Description |
|---|---|---|
| `/firms` | Server Component | List all firms with turnover progress |
| `/firms/new` | Server + Client | Add firm form |
| `/firms/[id]/edit` | Server + Client | Edit firm details |

---

## Files

| File | Purpose |
|---|---|
| `src/lib/db/firms.repo.ts` | SQL: getAllFirms, getFirmById, getActiveFirm, createFirm, updateFirm, updateFirmTurnover |
| `src/lib/services/firms.service.ts` | Business logic: getFirmsWithStatus (adds turnover_percent, is_near_threshold, is_at_threshold), resolveTargetFirm |
| `src/lib/validators/firms.schema.ts` | Zod: createFirmSchema, updateFirmSchema |
| `src/lib/actions/firms.actions.ts` | Server Actions: createFirmAction, updateFirmAction |
| `src/components/firms/firm-form.tsx` | Reusable form (Client Component) |
| `src/app/(dashboard)/firms/page.tsx` | List page |
| `src/app/(dashboard)/firms/new/page.tsx` | New firm page |
| `src/app/(dashboard)/firms/[id]/edit/page.tsx` | Edit firm page |

---

## Form Fields

| Field | Input Type | Validation | Notes |
|---|---|---|---|
| Firm Name | text | required, max 200 | |
| MSME Reg No | text | optional, max 50 | e.g. UDYAM-GJ-00-0000000 |
| Address | textarea | optional, max 500 | |
| Priority / Sequence | number | min 1, unique | Lower = receives entries first |
| Turnover Threshold (₹) | number | min 1 | Stored as paise. Default ₹20,00,000 |
| Status | select | active / inactive | |

---

## Service Layer: `getFirmsWithStatus()`

Extends each `Firm` with:
- `turnover_percent`: `(financial_year_turnover_paise / threshold_paise) * 100`
- `is_near_threshold`: `turnover_percent >= 90`
- `is_at_threshold`: `turnover_percent >= 100`

---

## Service Layer: `resolveTargetFirm(manualFirmId?)`

Returns the firm that should receive the next entry:
1. If `manualFirmId` provided → validate it exists and is active, return it
2. Otherwise → find first active firm where `financial_year_turnover_paise < threshold_paise`, ordered by `priority_sequence ASC`
3. If all firms are at threshold → throw error (no firm available)

---

## Audit Trail

Every create and update writes to `audit_log`:
- `entity_name`: `'firms'`
- `entity_id`: firm UUID
- `action`: `'create'` | `'update'`
- `old_value` / `new_value`: full firm row as JSON

---

## Error Handling

| Error | Handling |
|---|---|
| Duplicate `priority_sequence` | Caught (pg code `23505`, constraint `firms_priority_sequence_key`) → field error shown |
| Firm not found on edit | Returns `{ message: 'Firm not found.' }` to form |
| Any other DB error | Logged + re-thrown to error boundary |

---

## Dashboard Integration

The dashboard (`/`) calls `getFirmsWithStatus()` and displays:
- Total firm count + active count
- Combined turnover card
- Current active firm
- Per-firm progress bars with threshold warnings

---

## Open Questions

- Does `priority_sequence` reset at start of each financial year, or carry over?
- Does `financial_year_turnover_paise` reset on April 1 automatically (cron job needed)?
