import fs from 'fs'
import path from 'path'

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR'

export interface LogEntry {
  ts: string
  level: LogLevel
  reqId: string
  ip: string | null
  // TODO: replace null with session user ID once auth is implemented
  user: string | null
  action?: string
  method?: string
  path?: string
  duration?: number
  payload?: unknown
  response?: unknown
  message: string
  error?: {
    name: string
    message: string
    code?: string
    constraint?: string
    stack?: string
  }
}

const LOGS_DIR = path.join(process.cwd(), 'logs')
const SLOW_QUERY_MS = 500
const SENSITIVE_KEYS = new Set(['password', 'token', 'secret', 'key', 'authorization'])

function ensureLogsDir(): void {
  if (!fs.existsSync(LOGS_DIR)) {
    fs.mkdirSync(LOGS_DIR, { recursive: true })
  }
}

function todayFilePath(): string {
  const date = new Date().toISOString().slice(0, 10)
  return path.join(LOGS_DIR, `app-${date}.log`)
}

function writeEntry(entry: LogEntry): void {
  try {
    ensureLogsDir()
    fs.appendFileSync(todayFilePath(), JSON.stringify(entry) + '\n', 'utf8')
  } catch {
    console.error('[Logger] Failed to write log entry:', entry.message)
  }
}

function sanitize(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object') return payload
  if (Array.isArray(payload)) return payload.map(sanitize)
  return Object.fromEntries(
    Object.entries(payload as Record<string, unknown>).map(([k, v]) =>
      SENSITIVE_KEYS.has(k.toLowerCase()) ? [k, '***'] : [k, sanitize(v)]
    )
  )
}

function emit(level: LogLevel, data: Omit<LogEntry, 'ts' | 'level'>): void {
  const entry: LogEntry = {
    ts: new Date().toISOString(),
    level,
    ...data,
    payload: data.payload !== undefined ? sanitize(data.payload) : undefined,
  }

  const tag = `[${entry.level.padEnd(5)}] [${entry.reqId}] [ip:${entry.ip ?? '-'}] [user:${entry.user ?? '-'}]`
  if (level === 'ERROR') {
    console.error(tag, entry.message, entry.error?.message ?? '')
  } else if (level === 'WARN') {
    console.warn(tag, entry.message)
  } else {
    console.log(tag, entry.message)
  }

  writeEntry(entry)
}

export const logger = {
  debug: (data: Omit<LogEntry, 'ts' | 'level'>) => emit('DEBUG', data),
  info:  (data: Omit<LogEntry, 'ts' | 'level'>) => emit('INFO',  data),
  warn:  (data: Omit<LogEntry, 'ts' | 'level'>) => emit('WARN',  data),
  error: (data: Omit<LogEntry, 'ts' | 'level'>) => emit('ERROR', data),
}

export function serializeError(err: unknown): LogEntry['error'] {
  if (err instanceof Error) {
    const pg = err as Error & { code?: string; constraint?: string }
    return {
      name: err.name,
      message: err.message,
      code: pg.code,
      constraint: pg.constraint,
      stack: err.stack,
    }
  }
  return { name: 'UnknownError', message: String(err) }
}

export { SLOW_QUERY_MS }

// ── Log file reader (used by /admin/logs page) ──────────────────────────────

export function readLogEntries(date?: string): LogEntry[] {
  const dateStr = date ?? new Date().toISOString().slice(0, 10)
  const filePath = path.join(LOGS_DIR, `app-${dateStr}.log`)
  if (!fs.existsSync(filePath)) return []
  const raw = fs.readFileSync(filePath, 'utf8')
  return raw
    .split('\n')
    .filter(Boolean)
    .map((line) => { try { return JSON.parse(line) as LogEntry } catch { return null } })
    .filter((e): e is LogEntry => e !== null)
    .reverse() // newest first
}

export function getAvailableLogDates(): string[] {
  if (!fs.existsSync(LOGS_DIR)) return []
  return fs
    .readdirSync(LOGS_DIR)
    .filter((f) => f.startsWith('app-') && f.endsWith('.log'))
    .map((f) => f.slice(4, -4)) // strip "app-" and ".log"
    .sort()
    .reverse()
}
