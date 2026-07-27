import Link from 'next/link'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import {
  Table, TableBody, TableCell,
  TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { getAllJobBillsWithDetails } from '@/lib/db/job-bills.repo'
import { paisaToRupees } from '@/types'
import { DeleteJobBillButton } from '@/components/jobs/delete-job-bill-button'

const BILL_TYPE_LABELS: Record<string, string> = {
  gst: 'Tax Invoice',
  cash: 'Cash Invoice',
}

export default async function InvoicesPage() {
  const invoices = await getAllJobBillsWithDetails()

  return (
    <>
      <AppHeader
        title="Invoices"
        description="Job invoices raised to customers — cash and tax invoices"
      />

      <main className="flex-1 p-6">
        {invoices.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center space-y-3">
              <p className="text-sm text-muted-foreground">No invoices raised yet.</p>
              <Link href="/jobs" className={cn(buttonVariants({ size: 'sm' }), 'inline-flex')}>
                Go to Jobs
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Invoice No</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Job No</TableHead>
                  <TableHead>Party</TableHead>
                  <TableHead>Firm</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell className="text-muted-foreground">
                      {new Date(invoice.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{invoice.bill_no}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">{BILL_TYPE_LABELS[invoice.bill_type] ?? invoice.bill_type}</Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{invoice.job_no}</TableCell>
                    <TableCell className="font-medium">{invoice.party_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">#{invoice.firm_priority} {invoice.firm_name}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-amount font-semibold">{paisaToRupees(invoice.amount_paise)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link href={`/jobs/${invoice.job_id}/bill/${invoice.id}`} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
                          View
                        </Link>
                        <DeleteJobBillButton jobId={invoice.job_id} billId={invoice.id} billNo={invoice.bill_no} />
                      </div>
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
