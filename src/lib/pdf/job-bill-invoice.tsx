import path from 'path'
import { Document, Page, Text, View, StyleSheet, Font } from '@react-pdf/renderer'
import { paisaToRupees } from '@/types'
import type { Firm, Party, JobBill } from '@/types'
import type { JobWithParty } from '@/lib/db/jobs.repo'
import type { JobItemWithUnit } from '@/lib/db/job-items.repo'

// Helvetica (the default PDF core font) has no glyph for ₹ (U+20B9) — it
// renders as a superscript "1" placeholder. Noto Sans covers it, so every
// weight used in this document is registered against that one font file.
const notoSansPath = path.join(process.cwd(), 'public', 'fonts', 'NotoSans-Variable.ttf')
Font.register({
  family: 'NotoSans',
  fonts: [
    { src: notoSansPath, fontWeight: 400 },
    { src: notoSansPath, fontWeight: 700 },
  ],
})

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 10, fontFamily: 'NotoSans', color: '#1a1a1a' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  firmName: { fontSize: 16, fontWeight: 700 },
  muted: { color: '#666666' },
  invoiceTitle: { fontSize: 14, fontWeight: 700, textAlign: 'right' },
  section: { marginBottom: 12 },
  detailsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16, paddingTop: 8, borderTop: '1px solid #dddddd' },
  detailsCol: { flexDirection: 'column' },
  label: { fontSize: 8, color: '#888888', marginBottom: 2, textTransform: 'uppercase' },
  value: { fontSize: 10 },
  table: { marginTop: 8 },
  tableHeaderRow: { flexDirection: 'row', backgroundColor: '#f2f2f2', paddingVertical: 6, paddingHorizontal: 4 },
  tableRow: { flexDirection: 'row', paddingVertical: 6, paddingHorizontal: 4, borderBottom: '1px solid #eeeeee' },
  colDesc: { flex: 3 },
  colQty: { flex: 1, textAlign: 'right' },
  colRate: { flex: 1.2, textAlign: 'right' },
  colAmount: { flex: 1.2, textAlign: 'right' },
  th: { fontSize: 8, color: '#666666', textTransform: 'uppercase' },
  totalsBlock: { marginTop: 12, alignItems: 'flex-end' },
  totalsRow: { flexDirection: 'row', width: 200, justifyContent: 'space-between', paddingVertical: 3 },
  totalsRowFinal: { flexDirection: 'row', width: 200, justifyContent: 'space-between', paddingTop: 6, borderTop: '1px solid #1a1a1a' },
  totalLabel: { fontSize: 10 },
  totalValue: { fontSize: 10, fontWeight: 700 },
  notes: { marginTop: 20, fontSize: 9, color: '#666666' },
  footer: { marginTop: 32, fontSize: 8, color: '#999999', textAlign: 'center' },
})

interface JobBillInvoiceProps {
  firm: Firm
  party: Party
  job: JobWithParty
  bill: JobBill
  items: JobItemWithUnit[]
}

export function JobBillInvoice({ firm, party, job, bill, items }: JobBillInvoiceProps) {
  const formattedDate = new Date(bill.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  const itemsTotalPaise = items.reduce((sum, i) => sum + i.amount_paise, 0)
  const hasItems = items.length > 0

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.firmName}>{firm.name}</Text>
            {firm.address && <Text style={styles.muted}>{firm.address}</Text>}
            {firm.msme_reg_no && <Text style={styles.muted}>MSME Reg. No: {firm.msme_reg_no}</Text>}
          </View>
          <View>
            <Text style={styles.invoiceTitle}>{bill.bill_type === 'gst' ? 'TAX INVOICE' : 'CASH INVOICE'}</Text>
            <Text style={[styles.muted, { textAlign: 'right', marginTop: 2 }]}>{bill.bill_no}</Text>
          </View>
        </View>

        <View style={styles.detailsRow}>
          <View style={styles.detailsCol}>
            <Text style={styles.label}>Bill To</Text>
            <Text style={styles.value}>{party.name}</Text>
            {party.address && <Text style={styles.muted}>{party.address}</Text>}
            {party.contact && <Text style={styles.muted}>{party.contact}</Text>}
          </View>
          <View style={styles.detailsCol}>
            <Text style={styles.label}>Job No</Text>
            <Text style={styles.value}>{job.job_no}</Text>
          </View>
          <View style={styles.detailsCol}>
            <Text style={styles.label}>Date</Text>
            <Text style={styles.value}>{formattedDate}</Text>
          </View>
        </View>

        {job.site_location && (
          <View style={styles.section}>
            <Text style={styles.label}>Site</Text>
            <Text style={styles.value}>{job.site_location}</Text>
          </View>
        )}

        <View style={styles.table}>
          <View style={styles.tableHeaderRow}>
            <Text style={[styles.th, styles.colDesc]}>Description</Text>
            <Text style={[styles.th, styles.colQty]}>Qty</Text>
            <Text style={[styles.th, styles.colRate]}>Rate</Text>
            <Text style={[styles.th, styles.colAmount]}>Amount</Text>
          </View>

          {hasItems ? (
            items.map((item) => (
              <View key={item.id} style={styles.tableRow}>
                <Text style={styles.colDesc}>{item.item}</Text>
                <Text style={styles.colQty}>
                  {item.quantity}{item.unit_label ? ` ${item.unit_label}` : ''}
                </Text>
                <Text style={styles.colRate}>{item.rate_paise !== null ? paisaToRupees(item.rate_paise) : '—'}</Text>
                <Text style={styles.colAmount}>{paisaToRupees(item.amount_paise)}</Text>
              </View>
            ))
          ) : (
            <View style={styles.tableRow}>
              <Text style={styles.colDesc}>Services rendered</Text>
              <Text style={styles.colQty}>—</Text>
              <Text style={styles.colRate}>—</Text>
              <Text style={styles.colAmount}>{paisaToRupees(bill.amount_paise)}</Text>
            </View>
          )}
        </View>

        <View style={styles.totalsBlock}>
          {hasItems && itemsTotalPaise !== bill.amount_paise && (
            <View style={styles.totalsRow}>
              <Text style={styles.totalLabel}>Items Total</Text>
              <Text style={styles.totalValue}>{paisaToRupees(itemsTotalPaise)}</Text>
            </View>
          )}
          <View style={styles.totalsRowFinal}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{paisaToRupees(bill.amount_paise)}</Text>
          </View>
        </View>

        {bill.notes && (
          <View style={styles.notes}>
            <Text style={styles.label}>Notes</Text>
            <Text>{bill.notes}</Text>
          </View>
        )}

        <Text style={styles.footer}>This is a computer-generated invoice.</Text>
      </Page>
    </Document>
  )
}
