import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FirmForm } from '@/components/firms/firm-form'
import { createFirmAction } from '@/lib/actions/firms.actions'

export default function NewFirmPage() {
  return (
    <>
      <AppHeader
        title="Add Firm"
        description="Register a new business firm"
      />
      <main className="flex-1 p-6">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle className="text-base">Firm Details</CardTitle>
            <CardDescription>
              Enter the registration details for the new firm. The threshold
              defaults to ₹20,00,000 per financial year.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FirmForm action={createFirmAction} />
          </CardContent>
        </Card>
      </main>
    </>
  )
}
