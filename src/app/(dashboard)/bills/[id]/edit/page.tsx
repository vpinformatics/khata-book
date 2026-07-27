import { notFound } from 'next/navigation'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BillForm } from '@/components/bills/bill-form'
import { updateBillAction } from '@/lib/actions/bills.actions'
import { getBillById } from '@/lib/db/bills.repo'
import { getAllActiveTaxRates } from '@/lib/db/tax-rates.repo'

interface EditBillPageProps {
  params: Promise<{ id: string }>
}

export default async function EditBillPage({ params }: EditBillPageProps) {
  const { id } = await params
  const [bill, taxRates] = await Promise.all([getBillById(id), getAllActiveTaxRates()])
  if (!bill) notFound()

  const boundAction = updateBillAction.bind(null, id)

  return (
    <>
      <AppHeader title="Edit Bill" description={bill.bill_no} />
      <main className="flex-1 p-6">
        <Card className="max-w-3xl">
          <CardHeader>
            <CardTitle className="text-base">Bill Details</CardTitle>
          </CardHeader>
          <CardContent>
            <BillForm bill={bill} firms={[]} parties={[]} taxRates={taxRates} action={boundAction} />
          </CardContent>
        </Card>
      </main>
    </>
  )
}
