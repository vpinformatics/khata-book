import { notFound } from 'next/navigation'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { JobForm } from '@/components/jobs/job-form'
import { updateJobAction } from '@/lib/actions/jobs.actions'
import { getJobById } from '@/lib/db/jobs.repo'

interface EditJobPageProps {
  params: Promise<{ id: string }>
}

export default async function EditJobPage({ params }: EditJobPageProps) {
  const { id } = await params
  const job = await getJobById(id)
  if (!job) notFound()

  const boundAction = updateJobAction.bind(null, id)

  return (
    <>
      <AppHeader title="Edit Job" description={job.job_no} />
      <main className="flex-1 p-6">
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle className="text-base">Job Details</CardTitle>
          </CardHeader>
          <CardContent>
            <JobForm job={job} firms={[]} parties={[]} action={boundAction} />
          </CardContent>
        </Card>
      </main>
    </>
  )
}
