import { useState } from 'react'
import { EllipsisVertical, GitMerge, MessageSquare, RotateCcw, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Textarea } from '@/components/ui/textarea'
import { useConfirmationDialog } from '@/components/dismiss/confirmation/confirmation-dialog-context'
import { useTranslate } from '@/i18n/use-translate'
import type { GiteeWorkItem, GiteeWorkItemState } from '../../../../../shared/gitee/gitee-types'
import type { Repo } from '../../../../../shared/repository/repo-types'
import {
  addGiteeHostedReviewComment,
  mergeGiteeHostedReview,
  updateGiteeHostedReviewState
} from '../../right-sidebar/hosted-review/provider-actions/hosted-review-gitee-actions'
import { presentGiteePRMergeState } from '../../right-sidebar/hosted-review/provider-actions/gitee-pr-merge-state'

const MERGE_METHODS = ['merge', 'squash', 'rebase'] as const

export function GiteeReviewers({ reviewers }: { reviewers?: string[] }): React.JSX.Element {
  const names = reviewers ?? []
  if (names.length === 0) {
    return <span className="text-xs text-muted-foreground">—</span>
  }
  const extra = names.length > 2 ? ` +${names.length - 2}` : ''
  return (
    <span className="truncate text-xs text-muted-foreground" title={names.join(', ')}>
      {names.slice(0, 2).join(', ')}
      {extra}
    </span>
  )
}

export function GiteeRowActions({
  item,
  repo,
  onChanged
}: {
  item: GiteeWorkItem
  repo: Repo | null
  onChanged: (patch: { state?: GiteeWorkItemState }) => void
}): React.JSX.Element {
  const t = useTranslate()
  const confirm = useConfirmationDialog()
  const [busy, setBusy] = useState(false)
  const [commentOpen, setCommentOpen] = useState(false)
  const [commentBody, setCommentBody] = useState('')
  const canMerge =
    item.type === 'pr' &&
    presentGiteePRMergeState({ state: item.state, mergeable: item.mergeable ?? 'UNKNOWN' }, t)
      .directMergeAvailable
  const canClose = item.state === 'open' || item.state === 'draft'
  const canReopen = item.state === 'closed'
  const disabled = busy || !repo

  const fail = (error: string | undefined, fallback: string): void => {
    toast.error(error || fallback)
  }

  const runStateChange = async (nextState: 'open' | 'closed'): Promise<void> => {
    if (!repo) {
      return
    }
    const closing = nextState === 'closed'
    const confirmed = await confirm({
      title: closing
        ? t('auto.components.TaskPage.giteeCloseTitle', 'Close #{{number}}?', {
            number: item.number
          })
        : t('auto.components.TaskPage.giteeReopenTitle', 'Reopen #{{number}}?', {
            number: item.number
          }),
      description: t(
        'auto.components.TaskPage.giteeStateDescription',
        'This updates the work item on Gitee.'
      ),
      confirmLabel: closing
        ? t('auto.components.TaskPage.giteeClose', 'Close')
        : t('auto.components.TaskPage.giteeReopen', 'Reopen'),
      confirmVariant: closing ? 'destructive' : 'default'
    })
    if (!confirmed) {
      return
    }
    setBusy(true)
    const result = await updateGiteeHostedReviewState({
      repo,
      workItemNumber: item.number,
      nextState
    })
    setBusy(false)
    if (!result.ok) {
      fail(
        result.error,
        t('auto.components.TaskPage.giteeStateFailed', 'Failed to update the work item')
      )
      return
    }
    toast.success(
      closing
        ? t('auto.components.TaskPage.giteeClosed', 'Closed #{{number}}', { number: item.number })
        : t('auto.components.TaskPage.giteeReopened', 'Reopened #{{number}}', {
            number: item.number
          })
    )
    onChanged({ state: nextState })
  }

  const runMerge = async (method: (typeof MERGE_METHODS)[number]): Promise<void> => {
    if (!repo || !canMerge || item.type !== 'pr') {
      return
    }
    const label =
      method === 'squash'
        ? t('auto.components.TaskPage.giteeSquash', 'Squash')
        : method === 'rebase'
          ? t('auto.components.TaskPage.giteeRebase', 'Rebase')
          : t('auto.components.TaskPage.giteeMerge', 'Merge')
    const confirmed = await confirm({
      title: t('auto.components.TaskPage.giteeMergeTitle', '{{method}} pull request #{{number}}?', {
        method: label,
        number: item.number
      }),
      description: t(
        'auto.components.TaskPage.giteeMergeDescription',
        'This merges the pull request on Gitee.'
      ),
      confirmLabel: label
    })
    if (!confirmed) {
      return
    }
    setBusy(true)
    const result = await mergeGiteeHostedReview({ repo, prNumber: item.number, method })
    setBusy(false)
    if (!result.ok) {
      fail(
        result.error,
        t('auto.components.TaskPage.giteeMergeFailed', 'Failed to merge pull request')
      )
      return
    }
    toast.success(
      t('auto.components.TaskPage.giteeMerged', 'Merged pull request #{{number}}', {
        number: item.number
      })
    )
    onChanged({ state: 'merged' })
  }

  const submitComment = async (): Promise<void> => {
    if (!repo) {
      return
    }
    const body = commentBody.trim()
    if (!body) {
      return
    }
    setBusy(true)
    const result = await addGiteeHostedReviewComment({
      repo,
      workItemNumber: item.number,
      body,
      ...(item.type === 'issue' ? { target: 'issue' as const } : {})
    })
    setBusy(false)
    if (!result.ok) {
      fail(result.error, t('auto.components.TaskPage.giteeCommentFailed', 'Failed to add comment'))
      return
    }
    toast.success(t('auto.components.TaskPage.giteeCommentAdded', 'Comment added'))
    setCommentBody('')
    setCommentOpen(false)
  }

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={!repo || busy}
            onClick={(event) => event.stopPropagation()}
            aria-label={t('auto.components.TaskPage.giteeRowActions', 'Work item actions')}
          >
            <EllipsisVertical className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
          {item.type === 'pr'
            ? MERGE_METHODS.map((method) => (
                <DropdownMenuItem
                  key={method}
                  disabled={disabled || !canMerge}
                  onSelect={() => void runMerge(method)}
                >
                  <GitMerge className="size-4" />
                  {method === 'squash'
                    ? t('auto.components.TaskPage.giteeSquash', 'Squash')
                    : method === 'rebase'
                      ? t('auto.components.TaskPage.giteeRebase', 'Rebase')
                      : t('auto.components.TaskPage.giteeMerge', 'Merge')}
                </DropdownMenuItem>
              ))
            : null}
          {item.type === 'pr' ? <DropdownMenuSeparator /> : null}
          {canClose ? (
            <DropdownMenuItem disabled={disabled} onSelect={() => void runStateChange('closed')}>
              <XCircle className="size-4" />
              {t('auto.components.TaskPage.giteeClose', 'Close')}
            </DropdownMenuItem>
          ) : null}
          {canReopen ? (
            <DropdownMenuItem disabled={disabled} onSelect={() => void runStateChange('open')}>
              <RotateCcw className="size-4" />
              {t('auto.components.TaskPage.giteeReopen', 'Reopen')}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem disabled={disabled} onSelect={() => setCommentOpen(true)}>
            <MessageSquare className="size-4" />
            {t('auto.components.TaskPage.giteeComment', 'Comment')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={commentOpen} onOpenChange={setCommentOpen}>
        <DialogContent size="form" busy={busy}>
          <DialogHeader>
            <DialogTitle>
              {t('auto.components.TaskPage.giteeCommentTitle', 'Comment on #{{number}}', {
                number: item.number
              })}
            </DialogTitle>
            <DialogDescription>
              {t('auto.components.TaskPage.giteeCommentDescription', 'Posted on Gitee.')}
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={commentBody}
            onChange={(event) => setCommentBody(event.target.value)}
            rows={4}
            disabled={busy}
            aria-label={t('auto.components.TaskPage.giteeCommentBody', 'Comment')}
          />
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setCommentOpen(false)}>
              {t('auto.components.TaskPage.giteeCancel', 'Cancel')}
            </Button>
            <Button
              disabled={busy || commentBody.trim().length === 0}
              onClick={() => void submitComment()}
            >
              {t('auto.components.TaskPage.giteeComment', 'Comment')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
