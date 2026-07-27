import { notFound } from 'next/navigation'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FirmForm } from '@/components/firms/firm-form'
import { updateFirmAction } from '@/lib/actions/firms.actions'
import { getFirmById } from '@/lib/db/firms.repo'

interface EditFirmPageProps {
  params: Promise<{ id: string }>
}

export default async function EditFirmPage({ params }: EditFirmPageProps) {
  const { id } = await params
  const firm = await getFirmById(id)

  if (!firm) notFound()

  const boundAction = updateFirmAction.bind(null, id)

  return (
    <>
      <AppHeader
        title="Edit Firm"
        description={firm.name}
      />
      <main className="flex-1 p-6">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle className="text-base">Firm Details</CardTitle>
            <CardDescription>
              Update registration details. Turnover figures are read-only and
              updated automatically when vouchers are entered.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FirmForm firm={firm} action={boundAction} />
          </CardContent>
        </Card>
      </main>
    </>
  )
}
