import { AppHeader } from '@/components/layout/app-header'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default function VouchersPage() {
  return (
    <>
      <AppHeader
        title="Day Book"
        description="Date-wise voucher entries"
        actions={<Button size="sm" render={<Link href="/vouchers/new" />}>+ New Entry</Button>}
      />
      <main className="flex-1 p-6">
        <p className="text-sm text-muted-foreground">Voucher list coming soon.</p>
      </main>
    </>
  )
}
