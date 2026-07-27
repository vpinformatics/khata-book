# Module Spec — Logging System

## Status: ✅ Complete

---

## Purpose

Capture all server-side activity (actions, DB errors, slow queries, request metadata) to a daily rotating NDJSON log file. Provide an in-app log viewer at `/admin/logs` so the client can investigate issues without SSH access.

---

## Architecture

```
proxy.ts               → assigns x-request-id UUID to every request
Server Actions         → call logger.info / logger.error with action name, payload, result
DB query/transaction   → logger.warn for slow queries (>500ms), logger.error on failure
logs/app-YYYY-MM-DD.log → one NDJSON line per log entry (daily rotation)
/admin/logs            → Server Component reads log file, renders filterable table
```

---

## Log Entry Format (NDJSON)

Each line in the log file is one JSON object:

```ts
interface LogEntry {
  ts: string            // ISO 8601 UTC timestamp
  level: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR'
  action?: string       // e.g. 'createFirmAction', 'query'
  path?: string         // URL path (from request context)
  reqId?: string        // x-request-id UUID
  ip?: string | null    // client IP from x-forwarded-for
  user?: string | null  // user ID (null until auth implemented)
  durationMs?: number   // time taken in ms
  payload?: unknown     // sanitized input data
  result?: unknown      // sanitized output/response data
  message?: string      // human-readable description
  error?: {
    name: string
    message: string
    stack?: string
    code?: string       // pg error code e.g. '23505'
    constraint?: string // pg constraint name
  }
}
```

---

## Files

| File | Purpose |
|---|---|
| `src/lib/logger/index.ts` | Core logger: `emit()`, `sanitize()`, `logger.{debug,info,warn,error}()`, `serializeError()`, `readLogEntries()`, `getAvailableLogDates()` |
| `src/lib/logger/request-context.ts` | `getRequestContext()` — reads x-request-id, x-forwarded-for from headers() |
| `src/app/(dashboard)/admin/logs/page.tsx` | Log viewer Server Component |
| `src/proxy.ts` | Assigns x-request-id to every incoming request |

---

## Logger API

```ts
import { logger, serializeError } from '@/lib/logger'

// Structured log calls
logger.debug({ action: 'myAction', message: 'starting', payload: data })
logger.info({ action: 'myAction', message: 'success', result: output, durationMs: 120 })
logger.warn({ action: 'query', message: 'slow query', durationMs: 650, payload: { sql } })
logger.error({ action: 'myAction', message: 'failed', error: serializeError(err) })
```

---

## Sanitization

`sanitize()` masks values of keys matching: `password`, `token`, `secret`, `key`, `authorization` (case-insensitive). Masked value replaced with `"[REDACTED]"`. Applied recursively to nested objects. Applied to both `payload` and `result` before writing.

---

## Log File Storage

- Location: `logs/app-YYYY-MM-DD.log` (project root, gitignored)
- Format: one JSON object per line (NDJSON)
- Rotation: new file each calendar day (UTC)
- Retention: manual — no automatic cleanup currently
- Write failures: swallowed silently (logger never throws). Always also `console.log`s, so dev output is not lost.

---

## Request Context

```ts
// src/lib/logger/request-context.ts
export async function getRequestContext(): Promise<RequestContext> {
  const h = await headers()
  return {
    reqId: h.get('x-request-id') ?? crypto.randomUUID(),
    ip: h.get('x-forwarded-for')?.split(',')[0].trim() ?? h.get('x-real-ip') ?? null,
    user: null,  // TODO: replace with session?.user?.id when auth is implemented
  }
}
```

All Server Actions call `getRequestContext()` at the top and include `reqId`, `ip`, `user` in every log entry. This ensures every log entry can be traced back to a specific request.

---

## Usage Pattern in Server Actions

```ts
export async function createXxxAction(_prev: State, formData: FormData): Promise<State> {
  const ctx = await getRequestContext()
  const start = Date.now()

  logger.info({ ...ctx, action: 'createXxxAction', message: 'start', payload: rawData })

  const parsed = schema.safeParse(rawData)
  if (!parsed.success) {
    logger.warn({ ...ctx, action: 'createXxxAction', message: 'validation failed' })
    return { errors: parsed.error.flatten().fieldErrors }
  }

  try {
    const result = await createXxx(parsed.data)
    logger.info({ ...ctx, action: 'createXxxAction', message: 'success', result, durationMs: Date.now() - start })
    await logAudit(...)
    revalidatePath('/xxx')
    redirect('/xxx')
  } catch (err) {
    logger.error({ ...ctx, action: 'createXxxAction', message: 'db error', error: serializeError(err), durationMs: Date.now() - start })
    if (isUniqueViolation(err, 'constraint_name')) {
      return { errors: { field: ['Value already exists'] } }
    }
    throw err
  }
}
```

---

## DB Query Logging

In `src/lib/db/query.ts`:
- **Slow queries** (> `SLOW_QUERY_MS` = 500ms): `logger.warn` with SQL and duration
- **Query errors**: `logger.error` with SQL, params (sanitized), and serialized error
- **Transaction errors**: `logger.error` on rollback

---

## Log Viewer (`/admin/logs`)

**Route:** `/admin/logs`

Features:
- Date picker (HTML form submit, no JS event handler — Server Component)
- Level filter tabs (ALL / DEBUG / INFO / WARN / ERROR) — Link buttons with `?level=` query param
- Search input (filters on action, message, IP)
- Table columns: Timestamp (IST), Level badge, Action/Path, IP, User, Duration, Message
- Expandable rows (`<details>`) showing full payload and error stack trace
- Available dates listed (files that exist in `logs/`)

**No pagination currently** — reads entire log file. Add pagination if files grow large.

---

## Known Limitations / Future Work

1. **Auth user**: `user` field is always `null` until authentication is implemented. One `// TODO:` comment in `request-context.ts` — propagates automatically to all actions once auth is added
2. **Log rotation/cleanup**: no automatic pruning — files accumulate indefinitely. Add cron or startup cleanup if disk space is a concern
3. **Log viewer search**: current search is in-memory (all entries loaded). Consider streaming/pagination for large log files
4. **Structured log IDs**: `reqId` is set by `proxy.ts` — consistent across all log entries for a single request. Useful for filtering by request
5. **Remote logging**: currently file-only. Could add Loki / Datadog / Logtail transport later by adding another `emitter` in `logger/index.ts`
