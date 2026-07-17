import { AppHeader } from '@/components/layout/app-header'
import { Button } from '@/components/ui/button'

export default function FirmsPage() {
  return (
    <>
      <AppHeader
        title="Firms"
        description="Manage registered business firms"
        actions={<Button size="sm">+ Add Firm</Button>}
      />
      <main className="flex-1 p-6">
        <p className="text-sm text-muted-foreground">Firm management coming soon.</p>
      </main>
    </>
  )
}
