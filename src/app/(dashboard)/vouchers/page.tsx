import { AppHeader } from '@/components/layout/app-header'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import { getVouchersByFirm } from '@/lib/db/vouchers.repo'
import { getAllFirms } from '@/lib/db/firms.repo'
import { paisaToRupees } from '@/types'
import { getCurrentFinancialYear } from '@/lib/utils/financial-year'
import { DeleteVoucherButton } from '@/components/vouchers/delete-voucher-button'

interface VouchersPageProps {
  searchParams: Promise<{ firm_id?: string; fy?: string }>
}

const TYPE_LABELS: Record<string, string> = { cash: 'Cash', bank: 'Bank', neft: 'NEFT' }
const TYPE_COLORS: Record<string, string> = {
  cash: 'bg-amber-100 text-amber-800',
  bank: 'bg-blue-100 text-blue-800',
  neft: 'bg-violet-100 text-violet-800',
}

export default async function VouchersPage({ searchParams }: VouchersPageProps) {
  const { firm_id, fy } = await searchParams
  const [firms, currentFy] = [await getAllFirms(), getCurrentFinancialYear()]

  const selectedFirmId = firm_id ?? firms.find((f) => f.status === 'active')?.id ?? firms[0]?.id
  const selectedFy = fy ?? currentFy

  const vouchers = selectedFirmId
    ? await getVouchersByFirm(selectedFirmId, selectedFy)
    : []

  const selectedFirm = firms.find((f) => f.id === selectedFirmId)

  // Available financial years — current + 1 prior
  const fyYear = parseInt(currentFy.split('-')[0])
  const financialYears = [currentFy, `${fyYear - 1}-${fyYear}`]

  return (
    <>
      <AppHeader
        title="Day Book"
        description={selectedFirm ? `${selectedFirm.name} · ${selectedFy}` : 'All transactions'}
        actions={
          <Link
            href={`/vouchers/new${selectedFirmId ? `?firm_id=${selectedFirmId}` : ''}`}
            className={cn(buttonVariants({ size: 'sm' }))}
          >
            + New Entry
          </Link>
        }
      />

      <main className="flex-1 p-6 space-y-4">
        {/* Filters */}
        <form className="flex flex-wrap gap-3 items-center">
          {/* Firm selector */}
          <select
            name="firm_id"
            defaultValue={selectedFirmId}
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {firms.map((f) => (
              <option key={f.id} value={f.id}>
                #{f.priority_sequence} {f.name}
              </option>
            ))}
          </select>

          {/* Financial year selector */}
          <select
            name="fy"
            defaultValue={selectedFy}
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {financialYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>

          <button
            type="submit"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            Apply
          </button>
        </form>

        {/* Summary cards */}
        {vouchers.length > 0 && (() => {
          const totalCredit = vouchers.filter(v => v.entry_type === 'credit').reduce((s, v) => s + v.amount_paise, 0)
          const totalDebit = vouchers.filter(v => v.entry_type === 'debit').reduce((s, v) => s + v.amount_paise, 0)
          const closingBalance = vouchers[0]?.running_balance_paise ?? 0
          return (
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border bg-emerald-50 border-emerald-200 p-3">
                <p className="text-xs text-emerald-700 font-medium">Total Credit (In)</p>
                <p className="text-lg font-amount font-semibold text-emerald-800 mt-0.5">{paisaToRupees(totalCredit)}</p>
              </div>
              <div className="rounded-lg border bg-rose-50 border-rose-200 p-3">
                <p className="text-xs text-rose-700 font-medium">Total Debit (Out)</p>
                <p className="text-lg font-amount font-semibold text-rose-800 mt-0.5">{paisaToRupees(totalDebit)}</p>
              </div>
              <div className="rounded-lg border bg-card p-3">
                <p className="text-xs text-muted-foreground font-medium">Closing Balance</p>
                <p className={cn('text-lg font-amount font-semibold mt-0.5', closingBalance >= 0 ? 'text-foreground' : 'text-rose-700')}>
                  {paisaToRupees(closingBalance)}
                </p>
              </div>
            </div>
          )
        })()}

        {/* Day book table */}
        {vouchers.length === 0 ? (
          <div className="rounded-lg border border-dashed p-12 text-center">
            <p className="text-sm text-muted-foreground">No entries for this period.</p>
            <Link
              href={`/vouchers/new${selectedFirmId ? `?firm_id=${selectedFirmId}` : ''}`}
              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-4')}
            >
              + New Entry
            </Link>
          </div>
        ) : (
          <div className="rounded-lg border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 border-b">
                <tr>
                  <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[100px]">Date</th>
                  <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[130px]">Voucher No</th>
                  <th className="text-left px-3 py-2.5 font-medium text-muted-foreground">Party</th>
                  <th className="text-left px-3 py-2.5 font-medium text-muted-foreground w-[70px]">Mode</th>
                  <th className="text-right px-3 py-2.5 font-medium text-muted-foreground w-[120px]">Credit (In)</th>
                  <th className="text-right px-3 py-2.5 font-medium text-muted-foreground w-[120px]">Debit (Out)</th>
                  <th className="text-right px-3 py-2.5 font-medium text-muted-foreground w-[130px]">Balance</th>
                  <th className="px-3 py-2.5 w-[90px]"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {vouchers.map((v) => {
                  const dateStr = new Date(v.date).toLocaleDateString('en-IN', {
                    day: '2-digit', month: 'short', year: '2-digit',
                  })
                  return (
                    <tr key={v.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-3 py-2.5 text-muted-foreground tabular-nums">{dateStr}</td>
                      <td className="px-3 py-2.5 font-mono text-xs">{v.voucher_no}</td>
                      <td className="px-3 py-2.5">
                        <div>{v.party_name ?? <span className="text-muted-foreground text-xs">—</span>}</div>
                        {v.narration && (
                          <div className="text-xs text-muted-foreground truncate max-w-[200px]">{v.narration}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={cn('inline-flex px-1.5 py-0.5 rounded text-xs font-medium', TYPE_COLORS[v.type])}>
                          {TYPE_LABELS[v.type]}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-amount">
                        {v.entry_type === 'credit' ? (
                          <span className="text-emerald-700">{paisaToRupees(v.amount_paise)}</span>
                        ) : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-amount">
                        {v.entry_type === 'debit' ? (
                          <span className="text-rose-700">{paisaToRupees(v.amount_paise)}</span>
                        ) : '—'}
                      </td>
                      <td className={cn('px-3 py-2.5 text-right font-amount font-medium', v.running_balance_paise < 0 ? 'text-rose-700' : '')}>
                        {paisaToRupees(v.running_balance_paise)}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/vouchers/${v.id}/edit`}
                            className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                          >
                            Edit
                          </Link>
                          <DeleteVoucherButton id={v.id} voucherNo={v.voucher_no} />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  )
}
