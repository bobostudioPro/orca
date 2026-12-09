import { useCallback, useRef, type RefObject } from 'react'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { nextChecksPollBackoffMs } from '../../../../../../shared/github/checks/checks-detail-polling-policy'
import type { ChecksDetailPollingPolicy } from '../../../../../../shared/github/checks/checks-detail-polling-policy'
import { forgeOwnerHostIdForWorkspace } from '@/runtime/source-control/forge/forge-credential-target'
import { isWslDistroNotRunningRefusal } from '../../../../../../shared/remote-runtime/wsl-hosts/wsl-distro-not-running-refusal'
import { runWithFinally } from '@/lib/run-with-finally'
import { checksPanelHostedReviewAsyncResultKey } from './checks-panel-async-result-key'
import { fetchGiteaPRDetailsForChecks } from '../review-data/gitea-review-client'
import { checksPanelLoadErrorMessage } from '../review-data/checks-panel-forge-owner'
import type { ChecksPanelPollingInput } from './use-checks-panel-polling'

export type GiteaDetailsFetcher = (options?: {
  prNumberOverride?: number | null
  headShaOverride?: string | null
  commitAsCurrent?: boolean
  isRequestCurrent?: () => boolean
  background?: boolean
}) => Promise<void>

export function useGiteaDetailsFetch({
  modelRef,
  policyRef
}: {
  modelRef: RefObject<ChecksPanelPollingInput>
  policyRef: RefObject<ChecksDetailPollingPolicy>
}): GiteaDetailsFetcher {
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
      const targetNumber = prNumberOverride ?? activeGiteaReview?.number ?? null
      const targetHeadSha =
        headShaOverride === undefined ? (activeGiteaReview?.headSha ?? null) : headShaOverride
      if (!repo || !targetNumber) {
        return
      }
      const requestKey = checksPanelHostedReviewAsyncResultKey(
        hostedReviewCacheKey,
        branch,
        'gitea',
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
      const reportGiteaError = (err: unknown): void => {
        if (isRequestCurrent?.() === false || !isCurrentAsyncResult(requestKey)) {
          return
        }
        if (!isWslDistroNotRunningRefusal(err)) {
          console.warn('Failed to fetch Gitea / Forgejo PR details:', err)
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
            const details = await fetchGiteaPRDetailsForChecks({
              repoPath: repo.path,
              repoId: repo.id,
              prNumber: targetNumber,
              headSha: targetHeadSha,
              repoOwnerExecutionHostId: forgeOwnerHostIdForWorkspace(repo, activeWorktree),
              background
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
            reportGiteaError(err)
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
    [modelRef, policyRef]
  )
}
