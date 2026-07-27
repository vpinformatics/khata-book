import { notFound } from 'next/navigation'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { VoucherForm } from '@/components/vouchers/voucher-form'
import { updateVoucherAction } from '@/lib/actions/vouchers.actions'
import { getVoucherById } from '@/lib/db/vouchers.repo'
import { getAllFirms } from '@/lib/db/firms.repo'
import { getAllParties } from '@/lib/db/parties.repo'
import { isWithinEditWindow } from '@/lib/services/vouchers.service'

interface EditVoucherPageProps {
  params: Promise<{ id: string }>
}

export default async function EditVoucherPage({ params }: EditVoucherPageProps) {
  const { id } = await params
  const [voucher, firms, parties] = await Promise.all([
    getVoucherById(id),
    getAllFirms(),
    getAllParties(),
  ])

  if (!voucher || voucher.is_deleted) notFound()

  const withinWindow = isWithinEditWindow(voucher.created_at)
  const boundAction = updateVoucherAction.bind(null, id)

  return (
    <>
      <AppHeader
        title="Edit Voucher"
        description={`${voucher.voucher_no} · ${voucher.firm_name}`}
      />
      <main className="flex-1 p-6">
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle className="text-base">Transaction Details</CardTitle>
            {!withinWindow && (
              <CardDescription>
                Only date and narration can be edited after 6 hours.
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>
            <VoucherForm
              voucher={voucher}
              firms={firms}
              parties={parties}
              isRestricted={!withinWindow}
              action={boundAction}
            />
          </CardContent>
        </Card>
      </main>
    </>
  )
}
