import Link from 'next/link'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { readLogEntries, getAvailableLogDates, type LogLevel } from '@/lib/logger'

interface LogsPageProps {
  searchParams: Promise<{ date?: string; level?: string; search?: string }>
}

const LEVEL_STYLES: Record<LogLevel, string> = {
  DEBUG: 'bg-muted text-muted-foreground border-muted',
  INFO:  'bg-blue-50 text-blue-700 border-blue-200',
  WARN:  'bg-yellow-50 text-yellow-700 border-yellow-200',
  ERROR: 'bg-red-50 text-destructive border-red-200',
}

const ROW_STYLES: Record<LogLevel, string> = {
  DEBUG: '',
  INFO:  '',
  WARN:  'bg-yellow-50/40',
  ERROR: 'bg-red-50/50',
}

function fmt(ts: string): string {
  return new Date(ts).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  })
}

export default async function LogsPage({ searchParams }: LogsPageProps) {
  const params = await searchParams
  const selectedDate = params.date ?? new Date().toISOString().slice(0, 10)
  const levelFilter = (params.level ?? '') as LogLevel | ''
  const searchTerm = (params.search ?? '').toLowerCase()

  const dates = getAvailableLogDates()
  let entries = readLogEntries(selectedDate)

  if (levelFilter) {
    entries = entries.filter((e) => e.level === levelFilter)
  }
  if (searchTerm) {
    entries = entries.filter(
      (e) =>
        e.message.toLowerCase().includes(searchTerm) ||
        e.action?.toLowerCase().includes(searchTerm) ||
        e.ip?.includes(searchTerm) ||
        e.error?.message.toLowerCase().includes(searchTerm)
    )
  }

  const counts = { DEBUG: 0, INFO: 0, WARN: 0, ERROR: 0 }
  readLogEntries(selectedDate).forEach((e) => counts[e.level]++)

  function filterUrl(patch: Record<string, string>) {
    const p = new URLSearchParams({ date: selectedDate, level: levelFilter, search: params.search ?? '', ...patch })
    if (!p.get('level')) p.delete('level')
    if (!p.get('search')) p.delete('search')
    return `/admin/logs?${p}`
  }

  return (
    <>
      <AppHeader
        title="Application Logs"
        description={`Showing ${entries.length} entries for ${selectedDate} (IST)`}
      />

      <main className="flex-1 p-6 space-y-4">
        {/* Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Date selector */}
          <form method="GET" action="/admin/logs" className="flex items-center gap-1.5">
            <select
              name="date"
              defaultValue={selectedDate}
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring"
            >
              {dates.length === 0 && <option value={selectedDate}>{selectedDate}</option>}
              {dates.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            {levelFilter && <input type="hidden" name="level" value={levelFilter} />}
            {params.search && <input type="hidden" name="search" value={params.search} />}
            <button type="submit" className="h-8 px-3 rounded-lg border border-input text-xs hover:bg-muted">
              Go
            </button>
          </form>

          {/* Level filter */}
          <div className="flex gap-1.5">
            {(['', 'DEBUG', 'INFO', 'WARN', 'ERROR'] as const).map((lvl) => (
              <Link
                key={lvl || 'all'}
                href={filterUrl({ level: lvl })}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-medium border transition-colors',
                  levelFilter === lvl
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-transparent border-input hover:bg-muted',
                  lvl === '' && levelFilter === '' && 'bg-foreground text-background border-foreground'
                )}
              >
                {lvl || 'All'}
                {lvl && <span className="ml-1 opacity-70">{counts[lvl]}</span>}
              </Link>
            ))}
          </div>

          {/* Search */}
          <form method="GET" action="/admin/logs" className="flex gap-2">
            <input type="hidden" name="date" value={selectedDate} />
            {levelFilter && <input type="hidden" name="level" value={levelFilter} />}
            <input
              name="search"
              defaultValue={params.search ?? ''}
              placeholder="Search message, action, IP…"
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring w-56"
            />
            <button type="submit" className="h-8 px-3 rounded-lg border border-input text-xs hover:bg-muted">
              Search
            </button>
            {params.search && (
              <Link href={filterUrl({ search: '' })} className="h-8 px-3 rounded-lg border border-input text-xs hover:bg-muted flex items-center">
                Clear
              </Link>
            )}
          </form>
        </div>

        {/* Log table */}
        {entries.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center text-sm text-muted-foreground">
              No log entries found for the selected filters.
            </CardContent>
          </Card>
        ) : (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap">Time (IST)</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">Level</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">Action / Path</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">IP</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">User</th>
                    <th className="px-3 py-2 text-right font-medium text-muted-foreground">ms</th>
                    <th className="px-3 py-2 text-left font-medium text-muted-foreground">Message</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.slice(0, 500).map((entry, i) => (
                    <tr
                      key={i}
                      className={cn(
                        'border-b last:border-0',
                        ROW_STYLES[entry.level],
                        entry.level === 'ERROR' && 'border-red-100'
                      )}
                    >
                      <td className="px-3 py-2 font-mono whitespace-nowrap text-muted-foreground">
                        {fmt(entry.ts)}
                      </td>
                      <td className="px-3 py-2">
                        <span className={cn('inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold border', LEVEL_STYLES[entry.level])}>
                          {entry.level}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-foreground max-w-[160px] truncate">
                        {entry.action ?? entry.path ?? '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-muted-foreground whitespace-nowrap">
                        {entry.ip ?? '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-muted-foreground">
                        {entry.user ?? '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-right text-muted-foreground whitespace-nowrap">
                        {entry.duration != null ? `${entry.duration}` : '—'}
                      </td>
                      <td className="px-3 py-2 text-foreground">
                        <div>{entry.message}</div>
                        {entry.error && (
                          <div className="text-destructive mt-0.5 font-mono">
                            [{entry.error.name}] {entry.error.message}
                            {entry.error.constraint && ` (${entry.error.constraint})`}
                          </div>
                        )}
                        {entry.payload !== undefined && (
                          <details className="mt-1">
                            <summary className="text-muted-foreground cursor-pointer select-none hover:text-foreground">
                              payload
                            </summary>
                            <pre className="mt-1 rounded bg-muted p-2 text-[10px] overflow-x-auto max-w-md">
                              {JSON.stringify(entry.payload, null, 2) as string}
                            </pre>
                          </details>
                        )}
                        {entry.error?.stack && (
                          <details className="mt-1">
                            <summary className="text-destructive cursor-pointer select-none hover:opacity-80">
                              stack trace
                            </summary>
                            <pre className="mt-1 rounded bg-red-50 border border-red-100 p-2 text-[10px] text-destructive overflow-x-auto max-w-md whitespace-pre-wrap">
                              {entry.error.stack}
                            </pre>
                          </details>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {entries.length > 500 && (
                <p className="text-xs text-muted-foreground text-center py-3 border-t">
                  Showing first 500 of {entries.length} entries. Use filters to narrow results.
                </p>
              )}
            </div>
          </Card>
        )}
      </main>
    </>
  )
}
