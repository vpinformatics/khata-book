import { notFound } from 'next/navigation'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PartyForm } from '@/components/parties/party-form'
import { PartyFirmBalances } from '@/components/parties/party-firm-balances'
import { updatePartyAction, setPartyOpeningBalanceAction } from '@/lib/actions/parties.actions'
import { getPartyById } from '@/lib/db/parties.repo'
import { getBalancesForParty } from '@/lib/db/party-firm-balances.repo'
import { getAllFirms } from '@/lib/db/firms.repo'

interface EditPartyPageProps {
  params: Promise<{ id: string }>
}

export default async function EditPartyPage({ params }: EditPartyPageProps) {
  const { id } = await params
  const [party, firms, balances] = await Promise.all([
    getPartyById(id),
    getAllFirms(),
    getBalancesForParty(id),
  ])

  if (!party) notFound()

  const boundUpdateAction = updatePartyAction.bind(null, id)
  const boundBalanceAction = setPartyOpeningBalanceAction.bind(null, id)

  return (
    <>
      <AppHeader title="Edit Party" description={party.name} />
      <main className="flex-1 p-6 space-y-6">
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle className="text-base">Party Details</CardTitle>
          </CardHeader>
          <CardContent>
            <PartyForm party={party} action={boundUpdateAction} />
          </CardContent>
        </Card>

        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle className="text-base">Opening Balances</CardTitle>
            <CardDescription>
              This party can transact with any firm. Opening balance is tracked separately per firm.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PartyFirmBalances balances={balances} firms={firms} action={boundBalanceAction} />
          </CardContent>
        </Card>
      </main>
    </>
  )
}
