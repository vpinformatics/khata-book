import { notFound } from 'next/navigation'
import Link from 'next/link'
import { AppHeader } from '@/components/layout/app-header'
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

const BILL_TYPE_TITLES: Record<string, string> = {
  gst: 'TAX INVOICE',
  cash: 'CASH INVOICE',
}

export default async function JobBillDetailPage({ params }: JobBillDetailPageProps) {
  const { id, billId } = await params
  const [job, bill] = await Promise.all([getJobById(id), getJobBillById(billId)])
  if (!job || !bill || bill.job_id !== id) notFound()

  const items = await getItemsByBillId(billId)
  const formattedDate = new Date(bill.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  const hasItems = items.length > 0
  const itemsTotalPaise = items.reduce((sum, i) => sum + i.amount_paise, 0)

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

      <main className="flex-1 p-6">
        <div className="max-w-3xl mx-auto">
          {/* Invoice document */}
          <div className="rounded-xl border bg-card shadow-sm p-8 text-[13px] text-foreground">
            {/* Letterhead */}
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[21px] font-bold leading-tight">{job.firm_name}</p>
                {job.firm_address && <p className="text-[13px] text-muted-foreground mt-0.5">{job.firm_address}</p>}
                {job.firm_msme_reg_no && <p className="text-[13px] text-muted-foreground">MSME Reg. No: {job.firm_msme_reg_no}</p>}
              </div>
              <div className="text-right shrink-0">
                <p className="text-[18px] font-bold">{BILL_TYPE_TITLES[bill.bill_type] ?? bill.bill_type.toUpperCase()}</p>
                <p className="text-[13px] text-muted-foreground mt-0.5">{bill.bill_no}</p>
              </div>
            </div>

            {/* Bill To / meta */}
            <div className="flex items-start justify-between gap-6 mt-4 pt-2 border-t">
              <div className="flex flex-col">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Bill To</p>
                <p className="text-[13px] font-bold mt-0.5">{job.party_name}</p>
                {job.party_address && <p className="text-[13px] text-muted-foreground">{job.party_address}</p>}
                {job.party_contact && <p className="text-[13px] text-muted-foreground">{job.party_contact}</p>}
              </div>
              <div className="flex flex-col shrink-0">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Job No</p>
                <p className="text-[13px] mt-0.5">{job.job_no}</p>
              </div>
              <div className="flex flex-col shrink-0">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Date</p>
                <p className="text-[13px] mt-0.5">{formattedDate}</p>
              </div>
            </div>

            {job.site_location && (
              <div className="mt-4">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Site</p>
                <p className="text-[13px] mt-0.5">{job.site_location}</p>
              </div>
            )}

            {/* Line items */}
            <table className="w-full mt-4">
              <thead>
                <tr className="bg-muted/60">
                  <th className="text-left py-1.5 px-1 font-medium text-muted-foreground text-[11px] uppercase tracking-wide">Description</th>
                  <th className="text-right py-1.5 px-1 font-medium text-muted-foreground text-[11px] uppercase tracking-wide">Qty</th>
                  <th className="text-right py-1.5 px-1 font-medium text-muted-foreground text-[11px] uppercase tracking-wide">Rate</th>
                  <th className="text-right py-1.5 px-1 font-medium text-muted-foreground text-[11px] uppercase tracking-wide">Amount</th>
                </tr>
              </thead>
              <tbody>
                {hasItems ? (
                  items.map((item) => (
                    <tr key={item.id} className="border-b border-muted">
                      <td className="py-1.5 px-1 text-[13px]">{item.item}</td>
                      <td className="py-1.5 px-1 text-right font-amount text-[13px]">
                        {item.quantity}{item.unit_label ? ` ${item.unit_label}` : ''}
                      </td>
                      <td className="py-1.5 px-1 text-right font-amount text-[13px]">{item.rate_paise !== null ? paisaToRupees(item.rate_paise) : '—'}</td>
                      <td className="py-1.5 px-1 text-right font-amount text-[13px]">{paisaToRupees(item.amount_paise)}</td>
                    </tr>
                  ))
                ) : (
                  <tr className="border-b border-muted">
                    <td className="py-1.5 px-1 text-[13px]">Services rendered</td>
                    <td className="py-1.5 px-1 text-right font-amount text-[13px]">—</td>
                    <td className="py-1.5 px-1 text-right font-amount text-[13px]">—</td>
                    <td className="py-1.5 px-1 text-right font-amount text-[13px]">{paisaToRupees(bill.amount_paise)}</td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Totals */}
            <div className="flex justify-end mt-3">
              <div className="w-[220px] space-y-1">
                {hasItems && itemsTotalPaise !== bill.amount_paise && (
                  <div className="flex justify-between py-0.5 text-[13px]">
                    <span>Items Total</span>
                    <span className="font-amount">{paisaToRupees(itemsTotalPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-1.5 border-t border-foreground text-[13px]">
                  <span className="font-bold">Total</span>
                  <span className="font-amount font-bold">{paisaToRupees(bill.amount_paise)}</span>
                </div>
              </div>
            </div>

            {bill.notes && (
              <div className="mt-5">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Notes</p>
                <p className="text-[13px] mt-0.5 whitespace-pre-wrap">{bill.notes}</p>
              </div>
            )}

            <p className="text-[11px] text-muted-foreground text-center mt-8">
              This is a computer-generated invoice.
            </p>
          </div>
        </div>
      </main>
    </>
  )
}
