import Link from 'next/link'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import {
  Table, TableBody, TableCell,
  TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { getAllBillsWithParty } from '@/lib/db/bills.repo'
import { paisaToRupees } from '@/types'
import { DeleteBillButton } from '@/components/bills/delete-bill-button'

export default async function BillsPage() {
  const bills = await getAllBillsWithParty()

  return (
    <>
      <AppHeader
        title="Bills"
        description="Vendor bills and invoices"
        actions={<Link href="/bills/new" className={cn(buttonVariants({ size: 'sm' }))}>+ New Bill</Link>}
      />

      <main className="flex-1 p-6">
        {bills.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center space-y-3">
              <p className="text-sm text-muted-foreground">No vendor bills recorded yet.</p>
              <Link href="/bills/new" className={cn(buttonVariants({ size: 'sm' }), 'inline-flex')}>
                Add your first bill
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Bill No</TableHead>
                  <TableHead>Vendor Bill No</TableHead>
                  <TableHead>Party</TableHead>
                  <TableHead>Firm</TableHead>
                  <TableHead className="text-right">Subtotal</TableHead>
                  <TableHead className="text-right">Tax</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bills.map((bill) => (
                  <TableRow key={bill.id}>
                    <TableCell className="text-muted-foreground">
                      {new Date(bill.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{bill.bill_no}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">{bill.vendor_bill_no ?? '—'}</TableCell>
                    <TableCell className="font-medium">{bill.party_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">#{bill.firm_priority} {bill.firm_name}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-amount">{paisaToRupees(bill.subtotal_paise)}</TableCell>
                    <TableCell className="text-right font-amount">{paisaToRupees(bill.tax_paise)}</TableCell>
                    <TableCell className="text-right font-amount font-semibold">{paisaToRupees(bill.total_paise)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link href={`/bills/${bill.id}`} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
                          View
                        </Link>
                        <DeleteBillButton id={bill.id} billNo={bill.bill_no} />
                      </div>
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
