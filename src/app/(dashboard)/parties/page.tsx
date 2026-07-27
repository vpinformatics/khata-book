import Link from 'next/link'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import {
  Table, TableBody, TableCell,
  TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { getAllParties } from '@/lib/db/parties.repo'

export default async function PartiesPage() {
  const parties = await getAllParties()

  return (
    <>
      <AppHeader
        title="Parties"
        description="Manage party ledgers"
        actions={
          <Link href="/parties/new" className={cn(buttonVariants({ size: 'sm' }))}>
            + Add Party
          </Link>
        }
      />

      <main className="flex-1 p-6">
        {parties.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center space-y-3">
              <p className="text-sm text-muted-foreground">No parties added yet.</p>
              <Link href="/parties/new" className={cn(buttonVariants({ size: 'sm' }), 'inline-flex')}>
                Add your first party
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Party Name</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {parties.map((party) => (
                  <TableRow key={party.id}>
                    <TableCell className="font-medium">{party.name}</TableCell>

                    <TableCell className="text-muted-foreground text-sm">
                      {party.contact ?? '—'}
                    </TableCell>

                    <TableCell className="text-right">
                      <Link
                        href={`/parties/${party.id}/edit`}
                        className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
                      >
                        Edit
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </main>
    </>
  )
}
