import { AppHeader } from '@/components/layout/app-header'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default function BillsPage() {
  return (
    <>
      <AppHeader
        title="Bills"
        description="Vendor bills and invoices"
        actions={<Button size="sm" render={<Link href="/bills/new" />}>+ New Bill</Button>}
      />
      <main className="flex-1 p-6">
        <p className="text-sm text-muted-foreground">Bills list coming soon.</p>
      </main>
    </>
  )
}
