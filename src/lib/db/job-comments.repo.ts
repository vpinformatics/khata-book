import { query } from './query'
import { JobComment } from '@/types'

export async function getCommentsByJob(jobId: string): Promise<JobComment[]> {
  const result = await query<JobComment>(
    'SELECT * FROM job_comments WHERE job_id = $1 ORDER BY created_at ASC',
    [jobId]
  )
  return result.rows
}

export async function createJobComment(
  data: Omit<JobComment, 'id' | 'created_at' | 'updated_at'>
): Promise<JobComment> {
  const result = await query<JobComment>(
    `INSERT INTO job_comments (job_id, comment, created_by)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [data.job_id, data.comment, data.created_by]
  )
  return result.rows[0]
}

export async function updateJobComment(id: string, comment: string): Promise<JobComment | null> {
  const result = await query<JobComment>(
    `UPDATE job_comments SET comment = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [comment, id]
  )
  return result.rows[0] ?? null
}
