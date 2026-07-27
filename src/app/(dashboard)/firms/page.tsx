import Link from 'next/link'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { getFirmsWithStatus } from '@/lib/services/firms.service'
import { paisaToRupees } from '@/types'
import { AlertTriangle } from 'lucide-react'

export default async function FirmsPage() {
  const firms = await getFirmsWithStatus()

  return (
    <>
      <AppHeader
        title="Firms"
        description="Manage your registered business firms"
        actions={
          <Link href="/firms/new" className={cn(buttonVariants({ size: 'sm' }))}>
            + Add Firm
          </Link>
        }
      />

      <main className="flex-1 p-6">
        {firms.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <p className="text-sm text-muted-foreground">
                No firms configured yet.
              </p>
              <Link
                href="/firms/new"
                className={cn(buttonVariants({ size: 'sm' }), 'mt-4 inline-flex')}
              >
                Add your first firm
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Firm Name</TableHead>
                  <TableHead>MSME Reg. No.</TableHead>
                  <TableHead>Turnover</TableHead>
                  <TableHead>Threshold</TableHead>
                  <TableHead>Usage</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {firms.map((firm) => (
                  <TableRow key={firm.id}>
                    <TableCell className="text-muted-foreground font-amount">
                      {firm.priority_sequence}
                    </TableCell>

                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {firm.name}
                        {firm.is_at_threshold && (
                          <Badge variant="destructive" className="text-xs">
                            Threshold Reached
                          </Badge>
                        )}
                        {firm.is_near_threshold && !firm.is_at_threshold && (
                          <Badge variant="secondary" className="text-xs flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Near Limit
                          </Badge>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="text-muted-foreground text-xs">
                      {firm.msme_reg_no ?? '—'}
                    </TableCell>

                    <TableCell className="font-amount">
                      {paisaToRupees(firm.financial_year_turnover_paise)}
                    </TableCell>

                    <TableCell className="font-amount">
                      {paisaToRupees(firm.threshold_paise)}
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2 min-w-32">
                        <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full',
                              firm.is_at_threshold
                                ? 'bg-destructive'
                                : firm.is_near_threshold
                                ? 'bg-yellow-500'
                                : 'bg-primary'
                            )}
                            style={{
                              width: `${Math.min(firm.turnover_percent, 100)}%`,
                            }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground font-amount w-10 text-right">
                          {firm.turnover_percent.toFixed(0)}%
                        </span>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge
                        variant={firm.status === 'active' ? 'default' : 'outline'}
                        className="text-xs capitalize"
                      >
                        {firm.status}
                      </Badge>
                    </TableCell>

                    <TableCell className="text-right">
                      <Link
                        href={`/firms/${firm.id}/edit`}
                        className={cn(
                          buttonVariants({ variant: 'ghost', size: 'sm' })
                        )}
                      >
                        Edit
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </main>
    </>
  )
}
