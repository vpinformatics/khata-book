# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

---

## Stack

- **Next.js 16** with App Router (`src/app/`)
- **React 19**, **TypeScript 5**, **Tailwind CSS v4**
- **shadcn/ui** (Base UI variant — uses `@base-ui/react`, NOT Radix)
- No ESLint configured — TypeScript strict mode is the primary type gate

## Commands

```bash
npm run dev      # Start dev server (localhost:3001 if 3000 is occupied)
npm run build    # Production build + type check
npm run start    # Run production build
node migrations/run.js   # Run DB migrations
```

---

## Next.js 16 Breaking Changes (READ BEFORE CODING)

> `middleware.ts` is **deprecated** in Next.js 16. The file is now named **`proxy.ts`** and the exported function must be named **`proxy`**, not `middleware`.

```ts
// src/proxy.ts  ← correct filename
export function proxy(request: NextRequest) { ... }
export const config = { matcher: [...] }
```

Running `npx @next/codemod@canary middleware-to-proxy .` migrates automatically.

All other App Router conventions (`page.tsx`, `layout.tsx`, `error.tsx`, `loading.tsx`) are unchanged.

---

## Base UI (shadcn variant) Patterns

This project uses the **Base UI** variant of shadcn/ui (`@base-ui/react`). It is **NOT** the Radix variant. Key differences:

| Feature | Radix shadcn | Base UI shadcn (this project) |
|---|---|---|
| Render override | `asChild` prop | `render={<Component />}` prop |
| Tooltip delay | `delayDuration` | `delay` |
| Button as link | `<Button asChild><Link /></Button>` | `<Link className={cn(buttonVariants())}>` |
| Native button | `nativeButton` not a concept | Do NOT pass `nativeButton` prop |

### Link-as-button (correct pattern)
```tsx
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import Link from 'next/link'

<Link href="/firms/new" className={cn(buttonVariants({ size: 'sm' }))}>
  + Add Firm
</Link>
```

### SidebarMenuButton with Link
```tsx
<SidebarMenuButton render={<Link href={item.href} />}>
  <Icon className="h-4 w-4" />
  <span>{item.label}</span>
</SidebarMenuButton>
```

### aria-invalid does NOT work on Base UI Input
Base UI's `InputPrimitive` does not forward `aria-invalid` to the DOM. Apply error classes directly via `className`:
```tsx
const errorInputClass = 'border-destructive ring-3 ring-destructive/20 focus-visible:border-destructive'

<Input className={cn(errors.name && errorInputClass)} />
```

---

## Project Objective

Digitize manual bookkeeping (handwritten khata/ledger books) for a client with **3 MSME-registered business firms**. Supports party ledgers, day-book voucher entry, installment tracking, vendor billing, GST taxation, and multi-firm turnover-based entry routing.

---

## Hard Constraints (Non-Negotiable)

- **Database: PostgreSQL** — `pg` (node-postgres) native driver, raw parameterized SQL only
- **No ORM** — no Prisma, Drizzle, TypeORM, or query builders
- **Money stored as integer paise** — ₹1 = 100 paise. Convert to rupees only at display layer
- **Currency: INR only**
- **Multi-firm architecture** — every financial record belongs to exactly one firm
- **No direct SQL in route handlers or UI** — all DB access via repository layer (`lib/db/`)

---

## Architecture

```
src/
  proxy.ts              ← Next.js 16 proxy (replaces middleware.ts)
  app/
    (dashboard)/        ← All dashboard routes (layout with sidebar)
      page.tsx          ← Dashboard (/)
      firms/            ← Firms CRUD ✓ BUILT
      parties/          ← Parties CRUD ✓ BUILT
      vouchers/         ← Day Book CRUD ✓ BUILT
      jobs/             ← Jobs / Work Orders CRUD ✓ BUILT
      bills/            ← Vendor Bills CRUD ✓ BUILT
      installments/     ← Installments (stub)
      reports/          ← Reports (stub)
      admin/logs/       ← Log viewer ✓ BUILT
      error.tsx         ← Dashboard error boundary ✓
    error.tsx           ← Global error boundary ✓
    layout.tsx          ← Root layout (fonts, TooltipProvider, Toaster)
    globals.css         ← Tailwind v4 theme + .font-amount class
  components/
    layout/
      app-sidebar.tsx   ← 'use client' — nav with active state
      app-header.tsx    ← 'use client' — title + actions slot
    ui/                 ← shadcn/ui components (Base UI variant)
    firms/
      firm-form.tsx     ← 'use client' — reusable firm form ✓
    parties/
      party-form.tsx    ← 'use client' — reusable party form ✓
      party-firm-balances.tsx ← 'use client' — per-firm opening balance editor ✓
    jobs/
      job-form.tsx, job-item-form.tsx, job-bill-form.tsx,
      job-advance-form.tsx, job-comments.tsx, job-status-select.tsx ← 'use client' ✓
    bills/
      bill-form.tsx, delete-bill-button.tsx ← 'use client' ✓
  lib/
    db/
      pool.ts           ← pg.Pool singleton
      query.ts          ← query() + transaction() helpers (with error/slow-query logging)
      firms.repo.ts     ← Firms SQL + turnover rollover (resetStaleFirmTurnovers, resetFirmTurnoverIfStale) ✓
      parties.repo.ts   ← Parties SQL ✓
      party-firm-balances.repo.ts ← Per-firm opening balance SQL ✓
      vouchers.repo.ts  ← Vouchers SQL ✓
      jobs.repo.ts, job-items.repo.ts, job-bills.repo.ts,
      job-advances.repo.ts, job-units.repo.ts, job-comments.repo.ts ← Jobs SQL ✓
      bills.repo.ts, tax-rates.repo.ts ← Vendor Bills SQL ✓
      audit.repo.ts     ← Audit log SQL ✓
    services/
      firms.service.ts  ← Turnover status, auto-routing, self-healing FY rollover (ensureFreshTurnover) ✓
      vouchers.service.ts ← Balance calculation (transaction-locked, full recompute on edit/delete) ✓
      jobs.service.ts, job-bills.service.ts, job-advances.service.ts,
      job-units.service.ts ← Job numbering, bill/advance→voucher transactions, unit normalization ✓
      bills.service.ts  ← Tax calculation (CGST/SGST/IGST split) + numbering ✓
    actions/
      firms.actions.ts  ← Server Actions: createFirm, updateFirm ✓
      parties.actions.ts ← Server Actions: createParty, updateParty, setPartyOpeningBalanceAction ✓
      jobs.actions.ts, job-bills.actions.ts, job-advances.actions.ts ← Job Server Actions ✓
      bills.actions.ts  ← Server Actions: createBillAction, updateBillAction, deleteBillAction ✓
    validators/
      firms.schema.ts   ← Zod schemas ✓
      parties.schema.ts ← Zod schemas ✓
      vouchers.schema.ts ← Zod schemas ✓
      jobs.schema.ts    ← Zod schemas ✓
      bills.schema.ts   ← Zod schemas ✓
    logger/
      index.ts          ← File logger (NDJSON, daily rotation) ✓
      request-context.ts ← getRequestContext() helper ✓
    utils/
      financial-year.ts ← getCurrentFinancialYear(), getFinancialYearShortCode() — pure, no DB imports ✓
  types/
    index.ts            ← All interfaces + paisaToRupees(), rupeesToPaise() ✓
migrations/
  001_create_firms.sql        ✓ APPLIED
  002_create_parties.sql      ✓ APPLIED
  003_create_vouchers.sql     ✓ APPLIED
  004_create_installments.sql ✓ APPLIED
  005_create_tax_rates.sql    ✓ APPLIED (with seed data)
  006_create_bills.sql        ✓ APPLIED
  007_create_audit_log.sql    ✓ APPLIED
  008_make_parties_global.sql ✓ APPLIED (parties.firm_id/opening_balance_paise → party_firm_balances)
  009_create_jobs.sql         ✓ APPLIED (jobs, job_units, job_bills, job_items, job_advances, job_comments)
  010_job_advances_and_comments_editable.sql ✓ APPLIED (job_advances transaction details, job_comments.updated_at)
  011_firm_turnover_financial_year.sql ✓ APPLIED (firms.turnover_financial_year — self-healing FY rollover)
  012_add_bills_tax_type.sql  ✓ APPLIED (bills.tax_type: CGST_SGST / IGST / none)
  run.js                      ← Migration runner (note: re-runs every .sql file with no tracking table —
                                 apply new migrations individually against an existing DB, don't re-run from scratch)
logs/
  app-YYYY-MM-DD.log          ← Daily NDJSON log files (gitignored)
docs/
  specs/                      ← Module-level specification documents
```

**Flow:** UI → Server Action → `lib/services/` → `lib/db/` → PostgreSQL

---

## Tailwind v4

No `tailwind.config.js` — configured via `@theme` blocks in `globals.css`.

Custom classes:
- `.font-amount` → `font-mono tabular-nums tracking-tight` — use on all monetary values
- `--font-sans` → Inter (body text)
- `--font-mono` → JetBrains Mono (amounts, code)

---

## TypeScript Path Alias

`@/*` maps to `src/*`. Use this alias for all internal imports.

---

## Logging System

All server-side code logs to `logs/app-YYYY-MM-DD.log` (NDJSON format, daily rotation).

### Logger usage in Server Actions
```ts
import { logger, serializeError } from '@/lib/logger'
import { getRequestContext } from '@/lib/logger/request-context'

export async function myAction(_prev: State, formData: FormData): Promise<State> {
  const ctx = await getRequestContext()  // { reqId, ip, user }
  const start = Date.now()

  logger.info({ ...ctx, action: 'myAction', payload: rawData, message: 'myAction started' })

  try {
    // ... do work
    logger.info({ ...ctx, action: 'myAction', duration: Date.now() - start, message: 'myAction completed' })
  } catch (err) {
    logger.error({ ...ctx, action: 'myAction', duration: Date.now() - start, error: serializeError(err), message: 'myAction failed' })
    throw err
  }
}
```

### Log viewer
Navigate to `/admin/logs` to view, filter, and search logs in the browser.

### TODO — Auth placeholder
`getRequestContext()` returns `user: null` until auth is implemented. When auth is added, update `src/lib/logger/request-context.ts` — one change propagates to all actions.

---

## Server Action Pattern

```ts
'use server'
// 1. Parse FormData → raw object
// 2. Validate with Zod (safeParse — never throw on validation)
// 3. Call repository (wrap in try-catch for DB errors)
// 4. Log audit trail
// 5. revalidatePath() → redirect()
```

## Client Component Rules

**`'use client'` components MUST NEVER import from any file that chains to `pg`.**

Safe imports for client components:
- `@/lib/utils/financial-year` — pure util, no DB
- `@/types` — interfaces and display helpers only
- `@/lib/actions/*.actions` — Server Actions (serialised by Next.js)
- `@/components/ui/*` — UI only

Unsafe for client components (will cause bundling errors):
- `@/lib/db/*` — imports pg
- `@/lib/services/*` — imports db
- `@/lib/logger` — imports fs

---

## Financial Year

April 1 – March 31 (India standard).  
Format: `"2025-2026"` (string).  
`getCurrentFinancialYear()` lives in `src/lib/utils/financial-year.ts` — import only from there.

---

## Money Handling

```ts
// Store (paise)
const paise = Math.round(rupees * 100)

// Display (rupees, INR formatted)
import { paisaToRupees } from '@/types'
paisaToRupees(paise) // → "₹1,00,000.00"

// All _paise columns: BIGINT in PostgreSQL
// Never use DECIMAL/NUMERIC for money
```

---

## Resolved Decisions (2026-07-27)

1. **Firm priority carries over** — not reset per financial year. It's a fixed fact about the 3 firms (`firms.priority_sequence`), changed rarely, same order every year. Already matches how `getActiveFirm()` works (see below).
2. **₹20L threshold = gross sales only, tax-inclusive.** Every job bill's `amount_paise` counts toward `firms.financial_year_turnover_paise` at its full invoiced value — no tax-exclusive split needed (consistent with GST being out of scope for now, per [08-jobs.md](docs/specs/08-jobs.md)).
3. **Multi-user with roles.** Auth/roles are not implemented yet (see the `getRequestContext()` TODO below) — this is a real, separate, non-trivial piece of work (login, sessions, permissions, and replacing the hardcoded `SYSTEM_USER`/`'system'` constant across every action file) that needs its own dedicated plan before starting, not something to bolt on incidentally.
4. **Vendor bill attachments: local filesystem** for now (same pattern as any future `bills.attachment_url`), not cloud storage.

## Turnover Auto-Routing (fixed 2026-07-27)

`resolveTargetFirm()` / `getActiveFirm()` ([firms.service.ts](src/lib/services/firms.service.ts), [firms.repo.ts](src/lib/db/firms.repo.ts)) — the actual turnover-based auto-routing — and `updateFirmTurnover()` were both fully implemented but had never been called anywhere. Now wired into job-bill creation and used as the default (still manually overridable) firm on `/jobs/new` and `/vouchers/new`.

**Financial-year rollover is self-healing, not scheduler-based.** `firms.turnover_financial_year` tags which FY the current `financial_year_turnover_paise` figure belongs to. `ensureFreshTurnover()` checks this and zeroes any stale firm — called at the top of `getFirmsWithStatus()` (covers `/firms` and the dashboard) and `resolveTargetFirm()` (covers job/voucher creation), plus a transaction-scoped variant (`resetFirmTurnoverIfStale`) right before `updateFirmTurnover` in job-bill creation. No cron/Task Scheduler needed — the rollover happens automatically the next time anyone uses the app on or after April 1, and is audit-logged (`entity_name: 'firms'`, `reason: 'financial_year_rollover'`).

---

## Module Build Status

| Module | Status | Routes |
|---|---|---|
| Firms | ✅ Complete | `/firms`, `/firms/new`, `/firms/[id]/edit` |
| Parties | ✅ Complete | `/parties`, `/parties/new`, `/parties/[id]/edit` |
| Day Book / Vouchers | ✅ Complete | `/vouchers`, `/vouchers/new`, `/vouchers/[id]/edit` |
| Bills (Vendor) | ✅ Complete — see [docs/specs/04-bills.md](docs/specs/04-bills.md) | `/bills`, `/bills/new`, `/bills/[id]`, `/bills/[id]/edit` |
| Jobs / Work Orders | ✅ Complete — see [docs/specs/08-jobs.md](docs/specs/08-jobs.md) | `/jobs`, `/jobs/new`, `/jobs/[id]`, `/jobs/[id]/bill/new` |
| Installments | 🔲 Stub only | `/installments` |
| Reports | 🔲 Stub only | `/reports` |
| Logging / Admin | ✅ Complete | `/admin/logs` |
| Dashboard | ✅ Complete | `/` |

---

## Priorities (in order)

1. Correctness of running balances and reconciliation
2. Correctness of tax calculations
3. Correctness of firm-turnover tracking and routing
4. Auditability (nothing silently overwritten or lost)
5. Usability / UI polish
6. Additional features

This system replaces a manual ledger handling real money across multiple registered firms — accuracy and traceability take priority over speed or extra features.
