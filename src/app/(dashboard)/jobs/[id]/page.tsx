import { notFound } from 'next/navigation'
import Link from 'next/link'
import { MapPin, MessageSquare, PackageOpen, Receipt, Wallet, Wrench } from 'lucide-react'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getJobById } from '@/lib/db/jobs.repo'
import { getItemsByJob } from '@/lib/db/job-items.repo'
import { getBillsByJob } from '@/lib/db/job-bills.repo'
import { getAdvancesByJob } from '@/lib/db/job-advances.repo'
import { getCommentsByJob } from '@/lib/db/job-comments.repo'
import { getAllUnits } from '@/lib/db/job-units.repo'
import { computeJobTotals } from '@/lib/services/jobs.service'
import { addJobItemAction, updateJobItemAction, deleteJobItemAction } from '@/lib/actions/jobs.actions'
import { updateJobAdvanceAction } from '@/lib/actions/job-advances.actions'
import { paisaToRupees } from '@/types'
import { JobItemForm } from '@/components/jobs/job-item-form'
import { JobItemRow } from '@/components/jobs/job-item-row'
import { JobComments } from '@/components/jobs/job-comments'
import { JobAdvanceForm } from '@/components/jobs/job-advance-form'
import { JobAdvanceRow } from '@/components/jobs/job-advance-row'
import { JobStatusSelect } from '@/components/jobs/job-status-select'
import { DeleteJobBillButton } from '@/components/jobs/delete-job-bill-button'

const BILL_TYPE_LABELS: Record<string, string> = {
  gst: 'GST',
  cash: 'Cash',
}

interface JobDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const { id } = await params
  const job = await getJobById(id)
  if (!job) notFound()

  const [items, bills, advances, comments, units, totals] = await Promise.all([
    getItemsByJob(id),
    getBillsByJob(id),
    getAdvancesByJob(id),
    getCommentsByJob(id),
    getAllUnits(),
    computeJobTotals(id, job.quoted_amount_paise),
  ])

  const boundAddItemAction = addJobItemAction.bind(null, id)
  const unbilledCount = items.filter((i) => !i.bill_id).length
  const unitLabels = units.map((u) => u.display_label)

  return (
    <>
      <AppHeader
        title={job.job_no}
        description={`${job.party_name} · #${job.firm_priority} ${job.firm_name}`}
        actions={
          <div className="flex items-center gap-2">
            <Link href={`/jobs/${id}/edit`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
              Edit Job
            </Link>
            {unbilledCount > 0 && (
              <Link href={`/jobs/${id}/bill/new`} className={cn(buttonVariants({ size: 'sm' }))}>
                Generate Bill
              </Link>
            )}
          </div>
        }
      />

      <main className="flex-1 p-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Summary */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground font-medium">Status</p>
              <div className="mt-1.5">
                <JobStatusSelect jobId={id} status={job.status} pendingWarning={totals.pendingPaise !== null && totals.pendingPaise !== 0} />
              </div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <p className="flex items-center gap-1.5 text-xs text-amber-800 font-medium">
                <PackageOpen className="h-3.5 w-3.5" /> Unbilled Items
              </p>
              <p className="text-lg font-amount font-semibold mt-0.5 text-amber-900">{paisaToRupees(totals.unbilledItemsTotalPaise)}</p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                <Receipt className="h-3.5 w-3.5" /> Billed Total
              </p>
              <p className="text-lg font-amount font-semibold mt-0.5">{paisaToRupees(totals.billedTotalPaise)}</p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
              <p className="flex items-center gap-1.5 text-xs text-emerald-800 font-medium">
                <Wallet className="h-3.5 w-3.5" /> Advance Received
              </p>
              <p className="text-lg font-amount font-semibold mt-0.5 text-emerald-900">{paisaToRupees(totals.advanceTotalPaise)}</p>
            </div>
          </div>

          {job.quoted_amount_paise !== null && (
            <div className={cn(
              'rounded-lg border p-3 flex items-center justify-between',
              totals.pendingPaise === 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'
            )}>
              <div>
                <p className="text-xs text-muted-foreground font-medium">Quoted Total</p>
                <p className="font-amount font-semibold">{paisaToRupees(job.quoted_amount_paise)}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground font-medium">Pending</p>
                <p className={cn('font-amount font-semibold', (totals.pendingPaise ?? 0) > 0 ? 'text-amber-800' : 'text-emerald-800')}>
                  {paisaToRupees(totals.pendingPaise ?? 0)}
                </p>
              </div>
            </div>
          )}

          {job.site_location && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0" /> {job.site_location}
            </p>
          )}

          {/* Items */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Wrench className="h-4 w-4 text-muted-foreground" />
                Items {items.length > 0 && <span className="text-muted-foreground font-normal">· {items.length}</span>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {items.length > 0 && (
                <div className="rounded-lg border divide-y">
                  {items.map((item) => (
                    <JobItemRow
                      key={item.id}
                      item={item}
                      existingUnits={unitLabels}
                      updateAction={updateJobItemAction.bind(null, id, item.id)}
                      onDelete={deleteJobItemAction.bind(null, id, item.id)}
                    />
                  ))}
                </div>
              )}
              <JobItemForm jobId={id} existingUnits={unitLabels} action={boundAddItemAction} />
            </CardContent>
          </Card>

          {/* Bills */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Receipt className="h-4 w-4 text-muted-foreground" />
                Bills {bills.length > 0 && <span className="text-muted-foreground font-normal">· {bills.length}</span>}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {bills.length === 0 ? (
                <p className="text-sm text-muted-foreground">No bills raised yet.</p>
              ) : (
                <div className="rounded-lg border divide-y">
                  {bills.map((bill) => (
                    <div key={bill.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                      <Link href={`/jobs/${id}/bill/${bill.id}`} className="flex-1 flex items-center gap-3 min-w-0 hover:underline">
                        <span className="font-mono text-xs shrink-0">{bill.bill_no}</span>
                        <span className="text-muted-foreground shrink-0">
                          {new Date(bill.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </span>
                        <span className="text-xs rounded-full border px-1.5 py-0.5 text-muted-foreground shrink-0">
                          {BILL_TYPE_LABELS[bill.bill_type] ?? bill.bill_type}
                        </span>
                        {bill.notes && <span className="text-muted-foreground truncate">{bill.notes}</span>}
                      </Link>
                      <span className="font-amount shrink-0">{paisaToRupees(bill.amount_paise)}</span>
                      <DeleteJobBillButton jobId={id} billId={bill.id} billNo={bill.bill_no} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Advances */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Wallet className="h-4 w-4 text-muted-foreground" />
                Advances {advances.length > 0 && <span className="text-muted-foreground font-normal">· {advances.length}</span>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {advances.length > 0 && (
                <div className="rounded-lg border divide-y">
                  {advances.map((adv) => (
                    <JobAdvanceRow
                      key={adv.id}
                      advance={adv}
                      updateAction={updateJobAdvanceAction.bind(null, id, adv.id)}
                    />
                  ))}
                </div>
              )}
              <JobAdvanceForm jobId={id} firmId={job.firm_id} partyId={job.party_id} />
            </CardContent>
          </Card>

          {/* Comments */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                Comments {comments.length > 0 && <span className="text-muted-foreground font-normal">· {comments.length}</span>}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <JobComments jobId={id} comments={comments} />
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  )
}
