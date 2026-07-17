import { AppHeader } from '@/components/layout/app-header'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default function PartiesPage() {
  return (
    <>
      <AppHeader
        title="Parties"
        description="Manage party ledgers"
        actions={<Button size="sm" render={<Link href="/parties/new" />}>+ Add Party</Button>}
      />
      <main className="flex-1 p-6">
        <p className="text-sm text-muted-foreground">Party list coming soon.</p>
      </main>
    </>
  )
}
