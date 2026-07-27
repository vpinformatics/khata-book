'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { AlertCircle, Pencil, Send } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import { addJobCommentAction, updateJobCommentAction } from '@/lib/actions/jobs.actions'
import type { JobComment } from '@/types'

interface JobCommentsProps {
  jobId: string
  comments: JobComment[]
}

function SubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={cn(buttonVariants({ size: 'sm' }), 'gap-1.5')}>
      <Send className="h-3.5 w-3.5" /> {pending ? pendingLabel : label}
    </button>
  )
}

function JobCommentItem({ jobId, comment }: { jobId: string; comment: JobComment }) {
  const [editing, setEditing] = useState(false)
  const boundAction = updateJobCommentAction.bind(null, jobId, comment.id)
  const [state, formAction] = useActionState(boundAction, null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state && !state.errors) setEditing(false)
  }, [state])

  if (editing) {
    return (
      <li className="rounded-lg border bg-muted/20 p-2.5 text-sm">
        <form ref={formRef} action={formAction} className="space-y-2">
          <textarea
            name="comment"
            rows={2}
            defaultValue={comment.comment}
            className={cn(
              'flex min-h-[2.5rem] w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none',
              'resize-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
              state?.errors?.comment && 'border-destructive'
            )}
          />
          {state?.errors?.comment && (
            <p className="flex items-center gap-1.5 text-xs text-destructive">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {state.errors.comment[0]}
            </p>
          )}
          <div className="flex items-center gap-2">
            <SubmitButton label="Save" pendingLabel="Saving…" />
            <button type="button" onClick={() => setEditing(false)} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
              Cancel
            </button>
          </div>
        </form>
      </li>
    )
  }

  return (
    <li className="rounded-lg border bg-muted/20 p-2.5 text-sm group">
      <div className="flex items-start justify-between gap-2">
        <p className="whitespace-pre-wrap">{comment.comment}</p>
        <button onClick={() => setEditing(true)} title="Edit comment" className="text-muted-foreground hover:text-foreground transition-colors shrink-0">
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="text-xs text-muted-foreground mt-1">
        {new Date(comment.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
        {comment.updated_at && ' (edited)'}
      </p>
    </li>
  )
}

export function JobComments({ jobId, comments }: JobCommentsProps) {
  const boundAction = addJobCommentAction.bind(null, jobId)
  const [state, formAction] = useActionState(boundAction, null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state && !state.errors) formRef.current?.reset()
  }, [state])

  return (
    <div className="space-y-3">
      {comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No comments yet.</p>
      ) : (
        <ul className="space-y-2 max-h-64 overflow-y-auto">
          {comments.map((c) => <JobCommentItem key={c.id} jobId={jobId} comment={c} />)}
        </ul>
      )}

      <form ref={formRef} action={formAction} className="flex items-start gap-2">
        <div className="flex-1">
          <textarea
            name="comment"
            rows={2}
            placeholder="Add a comment…"
            className={cn(
              'flex min-h-[2.5rem] w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none',
              'placeholder:text-muted-foreground resize-none',
              'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
              state?.errors?.comment && 'border-destructive'
            )}
          />
          {state?.errors?.comment && (
            <p className="flex items-center gap-1.5 text-xs text-destructive mt-1">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {state.errors.comment[0]}
            </p>
          )}
        </div>
        <SubmitButton label="Post" pendingLabel="Posting…" />
      </form>
    </div>
  )
}
