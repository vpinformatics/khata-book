import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PartyForm } from '@/components/parties/party-form'
import { createPartyAction } from '@/lib/actions/parties.actions'

export default async function NewPartyPage() {
  return (
    <>
      <AppHeader title="Add Party" description="Add a new party" />
      <main className="flex-1 p-6">
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle className="text-base">Party Details</CardTitle>
            <CardDescription>
              A party can be used across any firm. Opening balances (if any) are set per firm from the edit page.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PartyForm action={createPartyAction} />
          </CardContent>
        </Card>
      </main>
    </>
  )
}
