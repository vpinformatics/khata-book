import { notFound } from 'next/navigation'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getJobById } from '@/lib/db/jobs.repo'
import { getUnbilledItemsByJob } from '@/lib/db/job-items.repo'
import { createJobBillAction } from '@/lib/actions/job-bills.actions'
import { JobBillForm } from '@/components/jobs/job-bill-form'

interface NewJobBillPageProps {
  params: Promise<{ id: string }>
}

export default async function NewJobBillPage({ params }: NewJobBillPageProps) {
  const { id } = await params
  const job = await getJobById(id)
  if (!job) notFound()

  const unbilledItems = await getUnbilledItemsByJob(id)
  const boundAction = createJobBillAction.bind(null, id, job.firm_id, job.party_id)

  return (
    <>
      <AppHeader title="Create Bill" description={`${job.job_no} · ${job.party_name}`} />
      <main className="flex-1 p-6">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle className="text-base">Bill Details</CardTitle>
          </CardHeader>
          <CardContent>
            <JobBillForm jobId={id} unbilledItems={unbilledItems} action={boundAction} />
          </CardContent>
        </Card>
      </main>
    </>
  )
}
