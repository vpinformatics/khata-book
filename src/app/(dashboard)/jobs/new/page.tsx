import { notFound } from 'next/navigation'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { JobForm } from '@/components/jobs/job-form'
import { createJobAction } from '@/lib/actions/jobs.actions'
import { getAllFirms } from '@/lib/db/firms.repo'
import { getAllParties } from '@/lib/db/parties.repo'
import { resolveTargetFirm } from '@/lib/services/firms.service'

interface NewJobPageProps {
  searchParams: Promise<{ firm_id?: string }>
}

export default async function NewJobPage({ searchParams }: NewJobPageProps) {
  const { firm_id } = await searchParams
  const [firms, parties] = await Promise.all([getAllFirms(), getAllParties()])

  const activeFirms = firms.filter((f) => f.status === 'active')
  if (activeFirms.length === 0) notFound()

  // Auto-route to the highest-priority firm still under its turnover threshold
  // (still fully overridable — this only picks the default selection)
  const routedFirm = await resolveTargetFirm(firm_id).catch(() => null)
  const defaultFirmId = firm_id ?? routedFirm?.id ?? activeFirms[0].id

  return (
    <>
      <AppHeader title="New Job" description="Log a new work order" />
      <main className="flex-1 p-6">
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle className="text-base">Job Details</CardTitle>
          </CardHeader>
          <CardContent>
            <JobForm firms={firms} parties={parties} defaultFirmId={defaultFirmId} action={createJobAction} />
          </CardContent>
        </Card>
      </main>
    </>
  )
}
