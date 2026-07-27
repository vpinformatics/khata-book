import { getFirmsWithStatus } from '@/lib/services/firms.service'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { paisaToRupees } from '@/types'
import { Building2, TrendingUp, AlertTriangle, CheckCircle2 } from 'lucide-react'

export default async function DashboardPage() {
  const firms = await getFirmsWithStatus()

  const activeFirm = firms.find((f) => f.status === 'active' && !f.is_at_threshold)
  const totalTurnoverPaise = firms.reduce(
    (sum, f) => sum + f.financial_year_turnover_paise,
    0
  )

  return (
    <>
      <AppHeader
        title="Dashboard"
        description="FY 2025–2026 overview"
      />

      <main className="flex-1 p-6 space-y-6">
        {/* Summary cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Firms
              </CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{firms.length}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {firms.filter((f) => f.status === 'active').length} active
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Combined Turnover
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold font-amount">{paisaToRupees(totalTurnoverPaise)}</p>
              <p className="text-xs text-muted-foreground mt-1">This financial year</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Active Firm
              </CardTitle>
              <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold truncate">
                {activeFirm?.name ?? '—'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {activeFirm
                  ? `Receiving new entries`
                  : 'All firms at threshold'}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Per-firm turnover */}
        <div>
          <h2 className="text-sm font-semibold mb-3">Firm Turnover Status</h2>
          <div className="space-y-3">
            {firms.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-muted-foreground text-sm">
                  No firms configured.{' '}
                  <a href="/firms" className="underline">
                    Add a firm
                  </a>{' '}
                  to get started.
                </CardContent>
              </Card>
            ) : (
              firms.map((firm) => (
                <Card key={firm.id}>
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{firm.name}</span>
                        {activeFirm?.id === firm.id && (
                          <Badge variant="default" className="text-xs">Active</Badge>
                        )}
                        {firm.is_at_threshold && (
                          <Badge variant="destructive" className="text-xs">Threshold Reached</Badge>
                        )}
                        {firm.is_near_threshold && !firm.is_at_threshold && (
                          <Badge variant="secondary" className="text-xs flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Near Limit
                          </Badge>
                        )}
                        {firm.status === 'inactive' && (
                          <Badge variant="outline" className="text-xs">Inactive</Badge>
                        )}
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {firm.turnover_percent.toFixed(1)}%
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          firm.is_at_threshold
                            ? 'bg-destructive'
                            : firm.is_near_threshold
                            ? 'bg-yellow-500'
                            : 'bg-primary'
                        }`}
                        style={{ width: `${firm.turnover_percent}%` }}
                      />
                    </div>

                    <div className="flex justify-between mt-1.5 text-xs text-muted-foreground font-amount">
                      <span>{paisaToRupees(firm.financial_year_turnover_paise)}</span>
                      <span>of {paisaToRupees(firm.threshold_paise)}</span>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      </main>
    </>
  )
}
