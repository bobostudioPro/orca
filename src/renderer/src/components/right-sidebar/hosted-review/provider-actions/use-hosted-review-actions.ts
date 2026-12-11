/* eslint-disable max-lines -- Why: every provider's merge, ready and state actions share one optimistic/refresh state machine and error copy path. */
import { gitLabApiFor } from '@/runtime/repository-gitlab/gitlab-owner-api'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import { useConfirmationDialog } from '@/components/dismiss/confirmation/confirmation-dialog-context'
import type { GitHubPRAutoMergeAction } from '@/components/github/github-pr-merge-state'
import type {
  HostedReviewInfo,
  HostedReviewProvider
} from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import type {
  GitHubPRMergeMethod,
  PRInfo
} from '../../../../../../shared/github/pull-requests/pull-request-types'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import {
  mergeGitHubHostedReview,
  setGitHubHostedReviewAutoMerge,
  updateGitHubHostedReviewState
} from './hosted-review-github-actions'
import { translate } from '@/i18n/i18n'
import { getHostedReviewStateChangeCopy } from './hosted-review-state-change-copy'
import { buildGitHubPRStackMergeConfirmation } from './github-pr-stack-confirmation'
import { useReadyHostedReviewAction } from './use-ready-hosted-review-action'
import { mergeGiteaHostedReview, updateGiteaHostedReviewState } from './hosted-review-gitea-actions'
import { mergeGiteeHostedReview, updateGiteeHostedReviewState } from './hosted-review-gitee-actions'
import { mergeCnbHostedReview, updateCnbHostedReviewState } from './hosted-review-cnb-actions'
import { codeHostErrorText } from '@/lib/source-control/remote/code-host-error-copy'

export type HostedReviewActionInfo = Pick<
  HostedReviewInfo,
  'provider' | 'number' | 'state' | 'status' | 'mergeable'
> &
  Partial<
    Pick<
      HostedReviewInfo,
      | 'checksSummary'
      | 'reviewDecision'
      | 'autoMergeEnabled'
      | 'autoMergeAllowed'
      | 'mergeQueueRequired'
      | 'mergeStateStatus'
      | 'gitlabProject'
    >
  >

export function useHostedReviewActions({
  review,
  githubPR,
  repo,
  provider,
  shortLabel,
  reviewLabel,
  defaultMergeMethod,
  autoMergeAction,
  onRefreshReview
}: {
  review: HostedReviewActionInfo
  githubPR?: PRInfo | null
  repo: Repo
  provider: HostedReviewProvider
  shortLabel: string
  reviewLabel: string
  defaultMergeMethod: GitHubPRMergeMethod
  autoMergeAction: GitHubPRAutoMergeAction | null
  onRefreshReview: () => Promise<void>
}): {
  merging: boolean
  readying: boolean
  stateUpdating: 'open' | 'closed' | null
  actionError: string | null
  handleMerge: (method?: GitHubPRMergeMethod) => Promise<void>
  handleAutoMerge: () => Promise<void>
  handleMarkReadyForReview: () => Promise<void>
  handleCloseReview: () => Promise<void>
  handleReopenReview: () => Promise<void>
} {
  const confirm = useConfirmationDialog()
  const [merging, setMerging] = useState(false)
  const [stateUpdating, setStateUpdating] = useState<'open' | 'closed' | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const { readying, handleMarkReadyForReview } = useReadyHostedReviewAction({
    reviewNumber: review.number,
    gitlabProject: review.gitlabProject,
    githubPR,
    repo,
    isGitLab: provider === 'gitlab',
    isGitea: provider === 'gitea',
    isGitee: provider === 'gitee',
    shortLabel,
    reviewLabel,
    onRefreshReview,
    setActionError
  })

  const handleMerge = useCallback(
    async (method: GitHubPRMergeMethod = defaultMergeMethod) => {
      if (provider === 'github' && githubPR?.stack) {
        const usesMergeQueue =
          review.mergeQueueRequired === true || githubPR.mergeQueueRequired === true
        const confirmed = await confirm(
          buildGitHubPRStackMergeConfirmation({
            stack: githubPR.stack,
            currentPRNumber: review.number,
            method,
            usesMergeQueue
          })
        )
        if (!confirmed) {
          return
        }
      }
      setMerging(true)
      setActionError(null)
      try {
        const result =
          provider === 'gitlab'
            ? await gitLabApiFor({
                repoPath: repo.path,
                repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
              }).mergeMR({
                repoPath: repo.path,
                repoId: repo.id,
                iid: review.number,
                projectRef: review.gitlabProject,
                method
              })
            : provider === 'gitea'
              ? await mergeGiteaHostedReview({ repo, prNumber: review.number, method })
              : provider === 'gitee'
                ? await mergeGiteeHostedReview({ repo, prNumber: review.number, method })
                : provider === 'cnb'
                  ? await mergeCnbHostedReview({ repo, prNumber: review.number, method })
                  : await mergeGitHubHostedReview({
                      repo,
                      prNumber: review.number,
                      method,
                      prRepo: githubPR?.prRepo ?? null,
                      expectedHeadSha: githubPR?.headSha ?? null
                    })
        if (!result.ok) {
          setActionError(codeHostErrorText(result))
        }
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Merge failed')
      } finally {
        setMerging(false)
        await onRefreshReview().catch(() => {})
      }
    },
    [
      confirm,
      githubPR?.headSha,
      githubPR?.prRepo,
      githubPR?.mergeQueueRequired,
      githubPR?.stack,
      provider,
      defaultMergeMethod,
      onRefreshReview,
      repo,
      review.gitlabProject,
      review.mergeQueueRequired,
      review.number
    ]
  )

  const handleAutoMerge = useCallback(async () => {
    if (provider !== 'github' || !autoMergeAction) {
      return
    }
    const enabled = autoMergeAction.kind === 'enable'
    setMerging(true)
    setActionError(null)
    try {
      const result = await setGitHubHostedReviewAutoMerge({
        repo,
        prNumber: review.number,
        enabled,
        method: enabled ? defaultMergeMethod : undefined,
        prRepo: githubPR?.prRepo ?? null
      })
      if (!result.ok) {
        setActionError(codeHostErrorText(result))
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Auto-merge update failed')
    } finally {
      setMerging(false)
      await onRefreshReview().catch(() => {})
    }
  }, [
    githubPR?.prRepo,
    provider,
    autoMergeAction,
    defaultMergeMethod,
    onRefreshReview,
    repo,
    review.number
  ])

  const handleReviewStateChange = useCallback(
    async (nextState: 'open' | 'closed') => {
      if (stateUpdating) {
        return
      }
      const isClosing = nextState === 'closed'
      const reviewRef = `${shortLabel} ${provider === 'gitlab' ? '!' : '#'}${review.number}`
      const copy = getHostedReviewStateChangeCopy(isClosing, reviewRef, reviewLabel)
      const confirmed = await confirm({
        title: copy.title,
        description: copy.description,
        confirmLabel: copy.confirmLabel,
        confirmVariant: isClosing ? 'destructive' : 'default'
      })
      if (!confirmed) {
        return
      }
      setStateUpdating(nextState)
      setActionError(null)
      try {
        const result =
          provider === 'gitlab'
            ? isClosing
              ? await gitLabApiFor({
                  repoPath: repo.path,
                  repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
                }).closeMR({
                  repoPath: repo.path,
                  repoId: repo.id,
                  iid: review.number,
                  projectRef: review.gitlabProject
                })
              : await gitLabApiFor({
                  repoPath: repo.path,
                  repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
                }).reopenMR({
                  repoPath: repo.path,
                  repoId: repo.id,
                  iid: review.number,
                  projectRef: review.gitlabProject
                })
            : provider === 'gitea'
              ? await updateGiteaHostedReviewState({ repo, prNumber: review.number, nextState })
              : provider === 'gitee'
                ? await updateGiteeHostedReviewState({
                    repo,
                    workItemNumber: review.number,
                    nextState
                  })
                : provider === 'cnb'
                  ? await updateCnbHostedReviewState({ repo, prNumber: review.number, nextState })
                  : await updateGitHubHostedReviewState({
                      repo,
                      prNumber: review.number,
                      prRepo: githubPR?.prRepo ?? null,
                      nextState
                    })
        if (!result.ok) {
          const message = codeHostErrorText(result)
          setActionError(message)
          toast.error(message)
        } else {
          toast.success(
            isClosing
              ? translate(
                  'auto.components.right.sidebar.HostedReviewActions.closedToast',
                  '{{value0}} closed',
                  { value0: shortLabel }
                )
              : translate(
                  'auto.components.right.sidebar.HostedReviewActions.377269db6f',
                  '{{value0}} reopened',
                  { value0: shortLabel }
                )
          )
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : copy.failure
        setActionError(message)
        toast.error(message)
      } finally {
        setStateUpdating(null)
        await onRefreshReview().catch(() => {})
      }
    },
    [
      confirm,
      githubPR?.prRepo,
      provider,
      onRefreshReview,
      repo,
      review.gitlabProject,
      review.number,
      reviewLabel,
      shortLabel,
      stateUpdating
    ]
  )

  return {
    merging,
    readying,
    stateUpdating,
    actionError,
    handleMerge,
    handleAutoMerge,
    handleMarkReadyForReview,
    handleCloseReview: () => handleReviewStateChange('closed'),
    handleReopenReview: () => handleReviewStateChange('open')
  }
}
