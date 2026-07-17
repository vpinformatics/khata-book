import { AppHeader } from '@/components/layout/app-header'

export default function ReportsPage() {
  return (
    <>
      <AppHeader
        title="Reports"
        description="Ledger statements, day-book summary, GST summary"
      />
      <main className="flex-1 p-6">
        <p className="text-sm text-muted-foreground">Reports coming soon.</p>
      </main>
    </>
  )
}
