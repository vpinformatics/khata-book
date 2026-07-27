import { notFound } from 'next/navigation'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BillForm } from '@/components/bills/bill-form'
import { createBillAction } from '@/lib/actions/bills.actions'
import { getAllFirms } from '@/lib/db/firms.repo'
import { getAllParties } from '@/lib/db/parties.repo'
import { getAllActiveTaxRates } from '@/lib/db/tax-rates.repo'

interface NewBillPageProps {
  searchParams: Promise<{ firm_id?: string }>
}

export default async function NewBillPage({ searchParams }: NewBillPageProps) {
  const { firm_id } = await searchParams
  const [firms, parties, taxRates] = await Promise.all([
    getAllFirms(),
    getAllParties(),
    getAllActiveTaxRates(),
  ])

  const activeFirms = firms.filter((f) => f.status === 'active')
  if (activeFirms.length === 0) notFound()

  // No turnover-based auto-routing here — a vendor bill is a purchase, not a
  // sale, so it belongs to whichever firm actually bought the goods/services,
  // not whichever firm has the most headroom under the ₹20L threshold.
  const defaultFirmId = firm_id ?? activeFirms[0].id

  return (
    <>
      <AppHeader title="New Bill" description="Record a vendor bill" />
      <main className="flex-1 p-6">
        <Card className="max-w-3xl">
          <CardHeader>
            <CardTitle className="text-base">Bill Details</CardTitle>
          </CardHeader>
          <CardContent>
            <BillForm firms={firms} parties={parties} taxRates={taxRates} defaultFirmId={defaultFirmId} action={createBillAction} />
          </CardContent>
        </Card>
      </main>
    </>
  )
}
