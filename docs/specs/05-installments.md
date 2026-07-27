# Module Spec — Installments / Loan Tracking

## Status: 🔲 Not yet built (stub page only)

---

## Purpose

Track recurring payment schedules for loans or fixed periodic commitments. Each installment has a due date, expected amount, and a status (pending / paid / overdue). Allows the client to see which payments are upcoming, which are past due, and reconcile against actual voucher payments.

---

## Business Rules

1. Every installment record belongs to exactly one firm and one party
2. Installments are created individually or as a batch (generate schedule)
3. Status is one of: `pending`, `paid`, `overdue`
4. Status transitions:
   - `pending` → `paid` when payment voucher is recorded and linked
   - `pending` → `overdue` automatically when `due_date < today` and not yet paid (computed at query time or via scheduled job)
5. `paid_at` is set when status changes to `paid`; `paid_voucher_id` links to the voucher that settled it
6. Soft delete only — never hard delete installment records
7. Amount may vary per installment (e.g. last payment smaller than regular amount)
8. Batch generation: create N installments from a start date with a fixed interval (monthly, weekly, custom)

---

## Database Table

```sql
CREATE TABLE installments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id          UUID NOT NULL REFERENCES firms(id),
  party_id         UUID NOT NULL REFERENCES parties(id),
  description      TEXT NOT NULL,                           -- e.g. "Loan EMI - HDFC Bank"
  amount_paise     BIGINT NOT NULL CHECK (amount_paise > 0),
  due_date         DATE NOT NULL,
  status           VARCHAR(10) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'paid', 'overdue')),
  paid_at          TIMESTAMPTZ,
  paid_voucher_id  UUID REFERENCES vouchers(id),            -- nullable, linked voucher
  notes            TEXT,
  is_deleted       BOOLEAN NOT NULL DEFAULT false,
  created_by       VARCHAR(100) NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by       VARCHAR(100) NOT NULL,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_installments_firm_id ON installments(firm_id);
CREATE INDEX idx_installments_party_id ON installments(party_id);
CREATE INDEX idx_installments_due_date ON installments(due_date);
CREATE INDEX idx_installments_status ON installments(status);
```

---

## Planned Routes

| Route | Type | Description |
|---|---|---|
| `/installments` | Server Component | List with status filter (pending/paid/overdue) |
| `/installments/new` | Server + Client | Add single installment |
| `/installments/new/batch` | Server + Client | Generate batch schedule |
| `/installments/[id]/mark-paid` | Server Action | Mark installment paid + link voucher |

---

## Planned Files

| File | Purpose |
|---|---|
| `src/lib/db/installments.repo.ts` | SQL: getAllInstallments, getInstallmentById, createInstallment, createInstallmentBatch, markPaid, getOverdueInstallments |
| `src/lib/services/installments.service.ts` | Business logic: generateSchedule, computeOverdueStatus, markAsPaid |
| `src/lib/validators/installments.schema.ts` | Zod: createInstallmentSchema, batchScheduleSchema |
| `src/lib/actions/installments.actions.ts` | Server Actions: createInstallmentAction, markPaidAction |
| `src/components/installments/installment-form.tsx` | Single installment form (Client Component) |
| `src/components/installments/batch-form.tsx` | Batch schedule generator (Client Component) |
| `src/app/(dashboard)/installments/page.tsx` | List page |
| `src/app/(dashboard)/installments/new/page.tsx` | New installment page |

---

## Form Fields (Single Installment)

| Field | Input Type | Validation | Notes |
|---|---|---|---|
| Firm | select | required UUID | |
| Party | select | required UUID | |
| Description | text | required | e.g. "HDFC Loan EMI" |
| Amount (₹) | number | > 0 | Stored as paise |
| Due Date | date | required | |
| Notes | textarea | optional | |

---

## Form Fields (Batch Schedule)

| Field | Input Type | Notes |
|---|---|---|
| Firm | select | |
| Party | select | |
| Description | text | Base description, auto-suffixed with e.g. "(1/12)" |
| Amount per instalment (₹) | number | |
| Start Date | date | Due date of first installment |
| Number of installments | number | e.g. 12 |
| Interval | select | Monthly / Weekly / Fortnightly / Custom (days) |
| Custom interval (days) | number | Shown only if Custom selected |

### Batch Generation Logic

```ts
function generateSchedule(params: BatchParams): InstallmentRow[] {
  const results = []
  let current = parseISO(params.startDate)
  for (let i = 0; i < params.count; i++) {
    results.push({
      ...params,
      description: `${params.description} (${i + 1}/${params.count})`,
      due_date: format(current, 'yyyy-MM-dd'),
    })
    current = addInterval(current, params.interval)
  }
  return results
}
```

---

## List Page Columns

| Column | Notes |
|---|---|
| Due Date | Sorted ascending (upcoming first) |
| Description | |
| Party | |
| Firm | Badge |
| Amount | ₹ formatted |
| Status | Badge: pending (yellow), paid (green), overdue (red) |
| Paid On | Date if paid |
| Actions | Mark Paid, View linked voucher |

---

## Status Display Logic

Overdue status is computed dynamically: `due_date < CURRENT_DATE AND status = 'pending'`.
Options for implementation:
1. **Query-time computation**: compute in SQL — `CASE WHEN due_date < CURRENT_DATE AND status = 'pending' THEN 'overdue' ELSE status END`
2. **Scheduled job**: daily cron that updates `status = 'overdue'` for past-due records

Recommendation: use query-time computation initially; add cron job later if dashboard needs overdue counts at rest.

---

## Dashboard Integration

Dashboard `/` can show:
- Count of overdue installments (red alert)
- Total overdue amount
- Next 30 days upcoming installments

---

## Open Questions (must resolve before building)

1. **Overdue status**: computed at query time or updated by scheduled job?
2. **Marking paid**: does marking paid automatically create a voucher, or just link to an existing one?
3. **Partial payments**: are partial payments tracked, or is each installment all-or-nothing?
4. **Editing**: can due date or amount be changed after creation?
