import { useCallback, useEffect, useState } from 'react'
import {
  CircleDot,
  FileText,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  GitPullRequestDraft,
  ListChecks,
  MessageSquare
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useConfirmationDialog } from '@/components/dismiss/confirmation/confirmation-dialog-context'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { cnbApiFor } from '@/runtime/repository-cnb/cnb-owner-api'
import { getRepoExecutionHostId } from '../../../../shared/execution-host/execution-host'
import type { Repo } from '../../../../shared/repository/repo-types'
import type { CnbPRFile, CnbWorkItem, CnbWorkItemDetails } from '../../../../shared/cnb/cnb-types'
import {
  addCnbHostedReviewComment,
  mergeCnbHostedReview,
  updateCnbHostedReview
} from '../right-sidebar/hosted-review/provider-actions/hosted-review-cnb-actions'
import { presentCnbPRMergeState } from '../right-sidebar/hosted-review/provider-actions/cnb-pr-merge-state'
import { runWithFinally } from '@/lib/run-with-finally'
import { CnbChecksTab } from './checks'
import { CnbConversationTab } from './conversation'
import { CnbFilesTab } from './files'
import { CnbItemHeader, CnbStatusStrip } from './header'

export function CnbItemPage({
  workItem,
  repo,
  initialTab = 'conversation',
  onUse,
  onClose
}: {
  workItem: CnbWorkItem
  repo: Repo | null
  initialTab?: 'conversation' | 'checks' | 'files'
  onUse: (item: CnbWorkItem) => void
  onClose: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const confirm = useConfirmationDialog()
  const [details, setDetails] = useState<CnbWorkItemDetails | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<'conversation' | 'checks' | 'files'>(initialTab)
  const [files, setFiles] = useState<CnbPRFile[]>([])
  const [filesLoading, setFilesLoading] = useState(false)
  const [filesError, setFilesError] = useState<string | null>(null)
  const [filesLoaded, setFilesLoaded] = useState(false)
  const [mergeBusy, setMergeBusy] = useState(false)
  const [stateBusy, setStateBusy] = useState(false)
  const [commentBusy, setCommentBusy] = useState(false)

  const loadDetails = useCallback(async (): Promise<void> => {
    if (!repo) {
      setError(t('auto.components.cnbItemPage.repoMissing', 'Repository not found'))
      return
    }
    setLoading(true)
    await runWithFinally(
      async () => {
        try {
          const next = await cnbApiFor({
            repoPath: repo.path,
            repoId: repo.id,
            repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
          }).workItemDetails({
            repoPath: repo.path,
            repoId: repo.id,
            repoOwnerExecutionHostId: getRepoExecutionHostId(repo),
            prNumber: workItem.number,
            type: workItem.type
          })
          setDetails(next)
          setError(null)
        } catch (loadError) {
          setError(loadError instanceof Error ? loadError.message : String(loadError))
        }
      },
      () => {
        setLoading(false)
      }
    )
  }, [repo, t, workItem.number, workItem.type])

  useEffect(() => {
    void loadDetails()
  }, [loadDetails])

  const loadFiles = useCallback(async (): Promise<void> => {
    if (!repo) {
      setFilesError(t('auto.components.cnbItemPage.repoMissing', 'Repository not found'))
      return
    }
    setFilesLoading(true)
    await runWithFinally(
      async () => {
        try {
          const next = await cnbApiFor({
            repoPath: repo.path,
            repoId: repo.id,
            repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
          }).prFiles({
            repoPath: repo.path,
            repoId: repo.id,
            repoOwnerExecutionHostId: getRepoExecutionHostId(repo),
            prNumber: workItem.number
          })
          setFiles(next)
          setFilesError(null)
          setFilesLoaded(true)
        } catch (loadError) {
          setFilesError(loadError instanceof Error ? loadError.message : String(loadError))
        }
      },
      () => {
        setFilesLoading(false)
      }
    )
  }, [repo, t, workItem.number])

  useEffect(() => {
    if (tab === 'files' && !filesLoaded && !filesLoading) {
      void loadFiles()
    }
  }, [filesLoaded, filesLoading, loadFiles, tab])

  const state = details?.state ?? workItem.state
  const isPr = workItem.type === 'pr'
  const mergePresentation = presentCnbPRMergeState(
    { state, mergeable: details?.mergeable ?? workItem.mergeable ?? 'UNKNOWN' },
    t
  )
  const canMerge = isPr && mergePresentation.directMergeAvailable
  const canClose = state === 'open' || state === 'draft'
  const canReopen = state === 'closed'

  const changeState = async (nextState: 'open' | 'closed'): Promise<void> => {
    if (!repo) {
      return
    }
    const closing = nextState === 'closed'
    const confirmed = await confirm({
      title: closing
        ? t('auto.components.TaskPage.cnbCloseTitle', 'Close #{{number}}?', {
            number: workItem.number
          })
        : t('auto.components.TaskPage.cnbReopenTitle', 'Reopen #{{number}}?', {
            number: workItem.number
          }),
      description: t(
        'auto.components.TaskPage.cnbStateDescription',
        'This updates the work item on CNB.'
      ),
      confirmLabel: closing
        ? t('auto.components.TaskPage.cnbClose', 'Close')
        : t('auto.components.TaskPage.cnbReopen', 'Reopen'),
      confirmVariant: closing ? 'destructive' : 'default'
    })
    if (!confirmed) {
      return
    }
    setStateBusy(true)
    const result = await updateCnbHostedReview({
      repo,
      prNumber: workItem.number,
      updates: { state: nextState, ...(isPr ? {} : { target: 'issue' as const }) }
    })
    setStateBusy(false)
    if (!result.ok) {
      toast.error(
        result.error ||
          t('auto.components.TaskPage.cnbStateFailed', 'Failed to update the work item')
      )
      return
    }
    toast.success(
      closing
        ? t('auto.components.TaskPage.cnbClosed', 'Closed #{{number}}', {
            number: workItem.number
          })
        : t('auto.components.TaskPage.cnbReopened', 'Reopened #{{number}}', {
            number: workItem.number
          })
    )
    void loadDetails()
  }

  const merge = async (method: 'merge' | 'squash' | 'rebase'): Promise<void> => {
    if (!repo || !canMerge) {
      return
    }
    const label =
      method === 'squash'
        ? t('auto.components.TaskPage.cnbSquash', 'Squash')
        : method === 'rebase'
          ? t('auto.components.TaskPage.cnbRebase', 'Rebase')
          : t('auto.components.TaskPage.cnbMerge', 'Merge')
    const confirmed = await confirm({
      title: t('auto.components.TaskPage.cnbMergeTitle', '{{method}} pull request #{{number}}?', {
        method: label,
        number: workItem.number
      }),
      description: t(
        'auto.components.TaskPage.cnbMergeDescription',
        'This merges the pull request on CNB.'
      ),
      confirmLabel: label
    })
    if (!confirmed) {
      return
    }
    setMergeBusy(true)
    const result = await mergeCnbHostedReview({ repo, prNumber: workItem.number, method })
    setMergeBusy(false)
    if (!result.ok) {
      toast.error(
        result.error || t('auto.components.TaskPage.cnbMergeFailed', 'Failed to merge pull request')
      )
      return
    }
    toast.success(
      t('auto.components.TaskPage.cnbMerged', 'Merged pull request #{{number}}', {
        number: workItem.number
      })
    )
    void loadDetails()
  }

  const submitComment = async (body: string): Promise<boolean> => {
    if (!repo) {
      return false
    }
    setCommentBusy(true)
    const result = await addCnbHostedReviewComment({
      repo,
      prNumber: workItem.number,
      body
    })
    setCommentBusy(false)
    if (!result.ok) {
      toast.error(
        result.error || t('auto.components.TaskPage.cnbCommentFailed', 'Failed to add comment')
      )
      return false
    }
    toast.success(t('auto.components.TaskPage.cnbCommentAdded', 'Comment added'))
    await loadDetails()
    return true
  }

  const copyLink = async (): Promise<void> => {
    try {
      await window.api.ui.writeClipboardText(workItem.url)
      toast.success(t('auto.components.cnbItemPage.linkCopied', 'Link copied'))
    } catch {
      toast.error(t('auto.components.cnbItemPage.copyFailed', 'Failed to copy link'))
    }
  }

  const stateLabel =
    state === 'open'
      ? t('auto.components.cnbItemPage.stateOpen', 'Open')
      : state === 'draft'
        ? t('auto.components.cnbItemPage.stateDraft', 'Draft')
        : state === 'merged'
          ? t('auto.components.cnbItemPage.stateMerged', 'Merged')
          : t('auto.components.cnbItemPage.stateClosed', 'Closed')
  const Icon = !isPr
    ? CircleDot
    : state === 'merged'
      ? GitMerge
      : state === 'closed'
        ? GitPullRequestClosed
        : state === 'draft'
          ? GitPullRequestDraft
          : GitPullRequest
  const backLabel = isPr
    ? t('auto.components.cnbItemPage.backToPrs', 'Pull requests')
    : t('auto.components.cnbItemPage.backToIssues', 'Issues')

  return (
    <div className="@container flex h-full min-h-0 flex-col overflow-hidden bg-background">
      <CnbItemHeader
        workItem={workItem}
        details={details}
        state={state}
        stateLabel={stateLabel}
        Icon={Icon}
        backLabel={backLabel}
        canClose={canClose}
        canReopen={canReopen}
        stateBusy={stateBusy}
        onClose={onClose}
        onUse={() =>
          onUse({
            ...workItem,
            ...(details?.headRef ? { headRef: details.headRef } : {})
          })
        }
        onCopyLink={() => void copyLink()}
        onChangeState={(next) => void changeState(next)}
      />
      {error ? (
        <div className="flex items-center gap-3 px-6 py-4 text-[12px] text-destructive">
          <span className="min-w-0 flex-1 break-words">{error}</span>
          <Button variant="outline" size="xs" onClick={() => void loadDetails()}>
            {t('auto.components.cnbItemPage.retry', 'Retry')}
          </Button>
        </div>
      ) : (
        <>
          <Tabs
            value={tab}
            onValueChange={(value) => {
              if (value === 'conversation' || value === 'checks' || value === 'files') {
                setTab(value)
              }
            }}
            className="shrink-0"
          >
            <div className="flex h-[38px] shrink-0 items-end border-b border-border/60 px-6">
              <TabsList variant="line" className="-ml-[3px]">
                <TabsTrigger value="conversation">
                  <MessageSquare className="size-3.5" />
                  {t('auto.components.cnbItemPage.conversation', 'Conversation')}
                </TabsTrigger>
                {isPr ? (
                  <TabsTrigger value="checks">
                    <ListChecks className="size-3.5" />
                    {t('auto.components.cnbItemPage.checks', 'Checks')}
                    {details && details.checksSummary.total > 0 ? (
                      <span className="ml-1 rounded-full bg-muted px-1.5 text-2xs text-muted-foreground">
                        {details.checksSummary.total}
                      </span>
                    ) : null}
                  </TabsTrigger>
                ) : null}
                {isPr ? (
                  <TabsTrigger value="files">
                    <FileText className="size-3.5" />
                    {t('auto.components.cnbItemPage.filesTitle', 'Files')}
                    {filesLoaded && files.length > 0 ? (
                      <span className="ml-1 rounded-full bg-muted px-1.5 text-2xs text-muted-foreground">
                        {files.length}
                      </span>
                    ) : null}
                  </TabsTrigger>
                ) : null}
              </TabsList>
            </div>
          </Tabs>
          {isPr ? (
            <CnbStatusStrip
              mergeLabel={mergePresentation.label}
              canMerge={canMerge}
              mergeBusy={mergeBusy}
              showMerge={state === 'open' || state === 'draft'}
              onMerge={(method) => void merge(method)}
            />
          ) : null}
          <div
            className={cn(
              'min-h-0 flex-1',
              tab === 'files' ? 'overflow-hidden' : 'overflow-y-auto scrollbar-sleek'
            )}
          >
            {tab === 'conversation' ? (
              <CnbConversationTab
                details={details}
                isPr={isPr}
                checksSummary={details?.checksSummary ?? null}
                loading={loading}
                submitting={commentBusy}
                onOpenChecks={() => setTab('checks')}
                onSubmitComment={submitComment}
              />
            ) : tab === 'checks' ? (
              <CnbChecksTab
                checks={details?.checks ?? []}
                summary={details?.checksSummary ?? null}
                loading={loading}
                onRefresh={() => void loadDetails()}
              />
            ) : tab === 'files' ? (
              <CnbFilesTab
                files={files}
                loading={filesLoading}
                error={filesError}
                onRefresh={() => void loadFiles()}
              />
            ) : null}
          </div>
        </>
      )}
    </div>
  )
}
