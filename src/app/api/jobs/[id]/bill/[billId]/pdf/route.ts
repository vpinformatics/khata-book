import { NextResponse } from 'next/server'
import { renderToBuffer } from '@react-pdf/renderer'
import { getJobById } from '@/lib/db/jobs.repo'
import { getJobBillById } from '@/lib/db/job-bills.repo'
import { getItemsByBillId } from '@/lib/db/job-items.repo'
import { getFirmById } from '@/lib/db/firms.repo'
import { getPartyById } from '@/lib/db/parties.repo'
import { JobBillInvoice } from '@/lib/pdf/job-bill-invoice'

interface RouteParams {
  params: Promise<{ id: string; billId: string }>
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { id, billId } = await params
  const bill = await getJobBillById(billId)
  if (!bill || bill.job_id !== id) {
    return NextResponse.json({ error: 'Bill not found' }, { status: 404 })
  }

  const job = await getJobById(id)
  if (!job) {
    return NextResponse.json({ error: 'Job not found' }, { status: 404 })
  }

  const [firm, party, items] = await Promise.all([
    getFirmById(job.firm_id),
    getPartyById(job.party_id),
    getItemsByBillId(billId),
  ])
  if (!firm || !party) {
    return NextResponse.json({ error: 'Firm or party not found' }, { status: 404 })
  }

  const pdfBuffer = await renderToBuffer(
    JobBillInvoice({ firm, party, job, bill, items })
  )

  const filename = `${bill.bill_no.replace(/\//g, '-')}.pdf`

  return new NextResponse(new Uint8Array(pdfBuffer), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
