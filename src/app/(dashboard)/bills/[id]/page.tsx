import { notFound } from 'next/navigation'
import Link from 'next/link'
import { Paperclip, Percent, ScrollText } from 'lucide-react'
import { AppHeader } from '@/components/layout/app-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getBillById } from '@/lib/db/bills.repo'
import { paisaToRupees } from '@/types'
import { DeleteBillButton } from '@/components/bills/delete-bill-button'

interface BillDetailPageProps {
  params: Promise<{ id: string }>
}

const TAX_TYPE_LABELS: Record<string, string> = {
  CGST_SGST: 'CGST + SGST (intra-state)',
  IGST: 'IGST (inter-state)',
  none: 'No tax',
}

export default async function BillDetailPage({ params }: BillDetailPageProps) {
  const { id } = await params
  const bill = await getBillById(id)
  if (!bill) notFound()

  return (
    <>
      <AppHeader
        title={bill.bill_no}
        description={`${bill.party_name} · #${bill.firm_priority} ${bill.firm_name}`}
        actions={
          <div className="flex items-center gap-2">
            <Link href={`/bills/${id}/edit`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
              Edit
            </Link>
            <DeleteBillButton id={id} billNo={bill.bill_no} redirectTo="/bills" />
          </div>
        }
      />

      <main className="flex-1 p-6">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground font-medium">Date</p>
              <p className="text-sm mt-0.5">{new Date(bill.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground font-medium">Vendor Bill No</p>
              <p className="text-sm mt-0.5">{bill.vendor_bill_no ?? '—'}</p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground font-medium">Tax Type</p>
              <p className="text-sm mt-0.5">{TAX_TYPE_LABELS[bill.tax_type]}</p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground font-medium">Total</p>
              <p className="text-lg font-amount font-semibold mt-0.5">{paisaToRupees(bill.total_paise)}</p>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <ScrollText className="h-4 w-4 text-muted-foreground" />
                Line Items
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-b">
                  <tr>
                    <th className="text-left px-4 py-2 font-medium text-muted-foreground">Description</th>
                    <th className="text-right px-4 py-2 font-medium text-muted-foreground">Qty</th>
                    <th className="text-right px-4 py-2 font-medium text-muted-foreground">Rate</th>
                    <th className="text-right px-4 py-2 font-medium text-muted-foreground">Tax %</th>
                    <th className="text-right px-4 py-2 font-medium text-muted-foreground">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {bill.line_items.map((li, i) => (
                    <tr key={i}>
                      <td className="px-4 py-2">{li.description}</td>
                      <td className="px-4 py-2 text-right font-amount">{li.quantity}</td>
                      <td className="px-4 py-2 text-right font-amount">{paisaToRupees(li.rate_paise)}</td>
                      <td className="px-4 py-2 text-right font-amount">{li.tax_rate_percent}%</td>
                      <td className="px-4 py-2 text-right font-amount">{paisaToRupees(li.amount_paise + li.cgst_paise + li.sgst_paise + li.igst_paise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {bill.tax_details.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Percent className="h-4 w-4 text-muted-foreground" />
                  Tax Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                {bill.tax_details.map((t, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{t.type} {t.rate_percent}%</span>
                    <span className="font-amount">{paisaToRupees(t.amount_paise)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <div className="max-w-xs ml-auto rounded-lg border bg-muted/20 p-3 space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="font-amount">{paisaToRupees(bill.subtotal_paise)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span className="font-amount">{paisaToRupees(bill.tax_paise)}</span></div>
            <div className="flex justify-between font-semibold pt-1 border-t"><span>Total</span><span className="font-amount">{paisaToRupees(bill.total_paise)}</span></div>
          </div>

          {bill.attachment_url && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Paperclip className="h-3.5 w-3.5 shrink-0" />
              Attachment: <a href={bill.attachment_url} className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">{bill.attachment_url}</a>
            </p>
          )}
        </div>
      </main>
    </>
  )
}
