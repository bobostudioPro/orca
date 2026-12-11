import { useCallback, useRef, type RefObject } from 'react'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { nextChecksPollBackoffMs } from '../../../../../../shared/github/checks/checks-detail-polling-policy'
import type { ChecksDetailPollingPolicy } from '../../../../../../shared/github/checks/checks-detail-polling-policy'
import { forgeOwnerHostIdForWorkspace } from '@/runtime/source-control/forge/forge-credential-target'
import { isWslDistroNotRunningRefusal } from '../../../../../../shared/remote-runtime/wsl-hosts/wsl-distro-not-running-refusal'
import { runWithFinally } from '@/lib/run-with-finally'
import { checksPanelHostedReviewAsyncResultKey } from './checks-panel-async-result-key'
import { checksPanelLoadErrorMessage } from '../review-data/checks-panel-forge-owner'
import type { ChecksPanelPollingInput } from './use-checks-panel-polling'
import type { PRCheckDetail } from '../../../../../../shared/github/checks/check-types'
import type { PRComment } from '../../../../../../shared/github/comments/comment-types'

export type WorkItemDetailsProvider = 'gitea' | 'gitee' | 'cnb'

export type WorkItemDetails = {
  checks: PRCheckDetail[]
  comments: PRComment[]
}

export type WorkItemDetailsFetcher = (options?: {
  prNumberOverride?: number | null
  headShaOverride?: string | null
  commitAsCurrent?: boolean
  isRequestCurrent?: () => boolean
  background?: boolean
}) => Promise<void>

export function useWorkItemDetailsFetch({
  modelRef,
  policyRef,
  provider,
  fetchDetails,
  logLabel
}: {
  modelRef: RefObject<ChecksPanelPollingInput>
  policyRef: RefObject<ChecksDetailPollingPolicy>
  provider: WorkItemDetailsProvider
  fetchDetails: (args: {
    repoPath: string
    repoId?: string
    prNumber: number
    headSha?: string | null
    repoOwnerExecutionHostId?: string
    background?: boolean
  }) => Promise<WorkItemDetails>
  logLabel: string
}): WorkItemDetailsFetcher {
  const loadingGenerationRef = useRef(0)
  return useCallback(
    async ({
      prNumberOverride,
      headShaOverride,
      commitAsCurrent = false,
      isRequestCurrent,
      background = false
    }: {
      prNumberOverride?: number | null
      headShaOverride?: string | null
      commitAsCurrent?: boolean
      isRequestCurrent?: () => boolean
      background?: boolean
    } = {}) => {
      const {
        activeGiteaReview,
        activeGiteeReview,
        activeCnbReview,
        repo,
        branch,
        hostedReviewCacheKey,
        asyncResultKeyRef,
        activeWorktree,
        isCurrentAsyncResult,
        setChecks,
        setChecksError,
        setChecksLoading,
        setComments,
        setCommentsError,
        setCommentsLoading,
        pollIntervalRef,
        prevChecksRef
      } = modelRef.current
      const activeReview =
        provider === 'gitea'
          ? activeGiteaReview
          : provider === 'gitee'
            ? activeGiteeReview
            : activeCnbReview
      const targetNumber = prNumberOverride ?? activeReview?.number ?? null
      const targetHeadSha =
        headShaOverride === undefined ? (activeReview?.headSha ?? null) : headShaOverride
      if (!repo || !targetNumber) {
        return
      }
      const requestKey = checksPanelHostedReviewAsyncResultKey(
        hostedReviewCacheKey,
        branch,
        provider,
        targetNumber,
        undefined,
        targetHeadSha
      )
      if (
        isRequestCurrent?.() === false ||
        (!commitAsCurrent && !isCurrentAsyncResult(requestKey))
      ) {
        return
      }
      if (commitAsCurrent) {
        asyncResultKeyRef.current = requestKey
      }
      const loadingGeneration = loadingGenerationRef.current + 1
      loadingGenerationRef.current = loadingGeneration
      setChecksLoading(true)
      setCommentsLoading(true)
      const reportError = (err: unknown): void => {
        if (isRequestCurrent?.() === false || !isCurrentAsyncResult(requestKey)) {
          return
        }
        if (!isWslDistroNotRunningRefusal(err)) {
          console.warn(`Failed to fetch ${logLabel} PR details:`, err)
        }
        const message = checksPanelLoadErrorMessage(err, getRepoExecutionHostId(repo))
        setChecksError(message)
        setCommentsError(message)
        policyRef.current.fail()
        pollIntervalRef.current = nextChecksPollBackoffMs(pollIntervalRef.current, 'failed')
      }
      await runWithFinally(
        async () => {
          try {
            const details = await fetchDetails({
              repoPath: repo.path,
              repoId: repo.id,
              prNumber: targetNumber,
              headSha: targetHeadSha,
              repoOwnerExecutionHostId: forgeOwnerHostIdForWorkspace(repo, activeWorktree),
              ...(background ? { background: true } : {})
            })
            if (isRequestCurrent?.() === false || !isCurrentAsyncResult(requestKey)) {
              return
            }
            setChecks(details.checks)
            setComments(details.comments)
            const signature = policyRef.current.accept(details.checks)
            pollIntervalRef.current = nextChecksPollBackoffMs(
              pollIntervalRef.current,
              signature === prevChecksRef.current ? 'unchanged' : 'changed'
            )
            prevChecksRef.current = signature
          } catch (err) {
            reportError(err)
          }
        },
        () => {
          if (
            loadingGenerationRef.current === loadingGeneration &&
            isCurrentAsyncResult(requestKey)
          ) {
            setChecksLoading(false)
            setCommentsLoading(false)
          }
        }
      )
    },
    [modelRef, policyRef, provider, fetchDetails, logLabel]
  )
}
