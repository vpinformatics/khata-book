import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { VoucherForm } from '@/components/vouchers/voucher-form'
import { createVoucherAction } from '@/lib/actions/vouchers.actions'
import { getAllFirms } from '@/lib/db/firms.repo'
import { getAllParties } from '@/lib/db/parties.repo'
import { resolveTargetFirm } from '@/lib/services/firms.service'
import { notFound } from 'next/navigation'

interface NewVoucherPageProps {
  searchParams: Promise<{ firm_id?: string }>
}

export default async function NewVoucherPage({ searchParams }: NewVoucherPageProps) {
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
      <AppHeader title="New Voucher Entry" description="Record a day-book transaction" />
      <main className="flex-1 p-6">
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle className="text-base">Transaction Details</CardTitle>
          </CardHeader>
          <CardContent>
            <VoucherForm
              firms={firms}
              parties={parties}
              defaultFirmId={defaultFirmId}
              action={createVoucherAction}
            />
          </CardContent>
        </Card>
      </main>
    </>
  )
}
