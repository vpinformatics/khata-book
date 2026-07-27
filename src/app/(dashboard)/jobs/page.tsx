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
import { getAllJobs } from '@/lib/db/jobs.repo'
import { getJobTotals } from '@/lib/db/job-items.repo'
import { paisaToRupees } from '@/types'
import type { JobStatus } from '@/types'

const STATUS_LABELS: Record<JobStatus, string> = {
  received: 'Received',
  in_progress: 'In Progress',
  billed: 'Billed',
  closed: 'Closed',
  cancelled: 'Cancelled',
}

const STATUS_COLORS: Record<JobStatus, string> = {
  received: 'bg-slate-100 text-slate-800',
  in_progress: 'bg-amber-100 text-amber-800',
  billed: 'bg-blue-100 text-blue-800',
  closed: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-rose-100 text-rose-800',
}

export default async function JobsPage() {
  const jobs = await getAllJobs()
  const totals = await Promise.all(jobs.map((j) => getJobTotals(j.id)))

  return (
    <>
      <AppHeader
        title="Jobs / Work Orders"
        description="All jobs across every firm"
        actions={
          <Link href="/jobs/new" className={cn(buttonVariants({ size: 'sm' }))}>
            + New Job
          </Link>
        }
      />

      <main className="flex-1 p-6">
        {jobs.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center space-y-3">
              <p className="text-sm text-muted-foreground">No jobs logged yet.</p>
              <Link href="/jobs/new" className={cn(buttonVariants({ size: 'sm' }), 'inline-flex')}>
                Log your first job
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job No</TableHead>
                  <TableHead>Date Received</TableHead>
                  <TableHead>Party</TableHead>
                  <TableHead>Firm</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Site Location</TableHead>
                  <TableHead className="text-right">Unbilled Total</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((job, idx) => (
                  <TableRow key={job.id}>
                    <TableCell className="font-mono text-xs">{job.job_no}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(job.date_received).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </TableCell>
                    <TableCell className="font-medium">{job.party_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">#{job.firm_priority} {job.firm_name}</Badge>
                    </TableCell>
                    <TableCell>
                      <span className={cn('inline-flex px-1.5 py-0.5 rounded text-xs font-medium', STATUS_COLORS[job.status])}>
                        {STATUS_LABELS[job.status]}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">{job.site_location ?? '—'}</TableCell>
                    <TableCell className="text-right font-amount">{paisaToRupees(totals[idx].unbilledTotalPaise)}</TableCell>
                    <TableCell className="text-right">
                      <Link href={`/jobs/${job.id}`} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
                        View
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
