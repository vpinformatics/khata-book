import { notFound } from 'next/navigation'
import Link from 'next/link'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getJobById } from '@/lib/db/jobs.repo'
import { getJobBillById } from '@/lib/db/job-bills.repo'
import { getItemsByBillId } from '@/lib/db/job-items.repo'
import { paisaToRupees } from '@/types'
import { DeleteJobBillButton } from '@/components/jobs/delete-job-bill-button'

interface JobBillDetailPageProps {
  params: Promise<{ id: string; billId: string }>
}

const BILL_TYPE_LABELS: Record<string, string> = {
  gst: 'GST Invoice',
  cash: 'Cash Invoice',
}

export default async function JobBillDetailPage({ params }: JobBillDetailPageProps) {
  const { id, billId } = await params
  const [job, bill] = await Promise.all([getJobById(id), getJobBillById(billId)])
  if (!job || !bill || bill.job_id !== id) notFound()

  const items = await getItemsByBillId(billId)

  return (
    <>
      <AppHeader
        title={bill.bill_no}
        description={`${job.job_no} · ${job.party_name} · #${job.firm_priority} ${job.firm_name}`}
        actions={
          <div className="flex items-center gap-2">
            <a href={`/api/jobs/${id}/bill/${billId}/pdf`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
              Download PDF
            </a>
            <Link href={`/vouchers`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
              View in Day Book
            </Link>
            <DeleteJobBillButton jobId={id} billId={billId} billNo={bill.bill_no} redirectTo={`/jobs/${id}`} />
          </div>
        }
      />

      <main className="flex-1 p-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-lg border bg-card p-3">
            <p className="text-xs text-muted-foreground font-medium">Date</p>
            <p className="text-sm mt-0.5">{new Date(bill.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
          </div>
          <div className="rounded-lg border bg-card p-3">
            <p className="text-xs text-muted-foreground font-medium">Bill Type</p>
            <p className="text-sm mt-0.5">{BILL_TYPE_LABELS[bill.bill_type] ?? bill.bill_type}</p>
          </div>
          <div className="rounded-lg border bg-card p-3">
            <p className="text-xs text-muted-foreground font-medium">Financial Year</p>
            <p className="text-sm mt-0.5">{bill.financial_year}</p>
          </div>
          <div className="rounded-lg border bg-card p-3">
            <p className="text-xs text-muted-foreground font-medium">Amount</p>
            <p className="text-lg font-amount font-semibold mt-0.5">{paisaToRupees(bill.amount_paise)}</p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Items Included</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {items.length === 0 ? (
              <p className="text-sm text-muted-foreground px-4 py-3">No items linked — this bill was raised with a manual amount.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-b">
                  <tr>
                    <th className="text-left px-4 py-2 font-medium text-muted-foreground">Item</th>
                    <th className="text-right px-4 py-2 font-medium text-muted-foreground">Qty</th>
                    <th className="text-right px-4 py-2 font-medium text-muted-foreground">Rate</th>
                    <th className="text-right px-4 py-2 font-medium text-muted-foreground">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2">{item.item}</td>
                      <td className="px-4 py-2 text-right font-amount">
                        {item.quantity} {item.unit_label ?? ''}
                      </td>
                      <td className="px-4 py-2 text-right font-amount">{item.rate_paise !== null ? paisaToRupees(item.rate_paise) : '—'}</td>
                      <td className="px-4 py-2 text-right font-amount">{paisaToRupees(item.amount_paise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        {bill.notes && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-wrap">{bill.notes}</p>
            </CardContent>
          </Card>
        )}
      </main>
    </>
  )
}
