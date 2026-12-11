import { useCallback, useLayoutEffect, useRef } from 'react'
import { toast } from 'sonner'

import { openGitHubPRLinkModal } from '../../hosted-review/provider-actions/github-pr-link-modal'
import type { ChecksPanelCheckAndReviewActionsInput } from './check-and-review-action-dependencies'
import { useUnlinkGitHubPullRequest } from './use-unlink-github-pull-request'

type RefreshLinkedGitHubPullRequest = (linkedPRNumber: number) => Promise<void>

export function useChecksPanelReviewLinkActions(
  model: ChecksPanelCheckAndReviewActionsInput,
  refreshLinkedGitHubPullRequest: RefreshLinkedGitHubPullRequest
) {
  const {
    activeReview,
    activeWorktree,
    activeWorktreeId,
    branch,
    fetchHostedReviewForBranch,
    linkedGiteaPR,
    linkedGiteePR,
    linkedCnbPR,
    linkedGitLabMR,
    linkedPR,
    localExecutionScope,
    openModal,
    repo,
    repoConnectionId,
    runtimeEnvironmentId,
    suppressedGitHubPR,
    updateWorktreeMeta
  } = model
  const reviewLinkScopeKey = JSON.stringify([
    repo?.id ?? null,
    repo?.path ?? null,
    activeWorktree?.id ?? null,
    activeWorktree?.path ?? null,
    branch,
    activeWorktree?.hostId ?? null,
    repo?.executionHostId ?? null,
    repoConnectionId,
    runtimeEnvironmentId,
    localExecutionScope
  ])
  const reviewLinkScopeKeyRef = useRef(reviewLinkScopeKey)
  const reviewLinkActionGenerationRef = useRef(0)
  useLayoutEffect(() => {
    reviewLinkScopeKeyRef.current = reviewLinkScopeKey
  }, [reviewLinkScopeKey])

  const unlinkGitHubPullRequest = useUnlinkGitHubPullRequest({
    activeReview,
    activeWorktree,
    activeWorktreeId,
    linkedPR,
    updateWorktreeMeta
  })

  const handleUnlinkReview = useCallback(async () => {
    if (!activeWorktreeId || !activeWorktree || !activeReview) {
      return
    }
    reviewLinkActionGenerationRef.current += 1
    if (activeReview.provider === 'github') {
      await unlinkGitHubPullRequest()
      return
    }
    if (activeReview.provider === 'gitea') {
      const result = await updateWorktreeMeta(
        activeWorktreeId,
        { linkedGiteaPR: null },
        { executionHostId: activeWorktree.hostId }
      )
      if (!result.ok) {
        toast.error(result.error)
      }
      return
    }
    if (activeReview.provider === 'gitee') {
      const result = await updateWorktreeMeta(
        activeWorktreeId,
        { linkedGiteePR: null },
        { executionHostId: activeWorktree.hostId }
      )
      if (!result.ok) {
        toast.error(result.error)
      }
      return
    }
    if (activeReview.provider === 'cnb') {
      const result = await updateWorktreeMeta(
        activeWorktreeId,
        { linkedCnbPR: null },
        { executionHostId: activeWorktree.hostId }
      )
      if (!result.ok) {
        toast.error(result.error)
      }
      return
    }
    if (linkedGitLabMR === null) {
      return
    }
    const result = await updateWorktreeMeta(
      activeWorktreeId,
      { linkedGitLabMR: null },
      { executionHostId: activeWorktree.hostId }
    )
    if (!result.ok) {
      toast.error(result.error)
    }
  }, [
    activeReview,
    activeWorktree,
    activeWorktreeId,
    linkedGitLabMR,
    unlinkGitHubPullRequest,
    updateWorktreeMeta
  ])

  const openLinkCnbReviewModal = useCallback(() => {
    if (!activeWorktreeId || !activeWorktree || !activeReview || !repo || !branch) {
      return
    }
    const openedScopeKey = reviewLinkScopeKey
    openModal('edit-meta', {
      worktreeId: activeWorktreeId,
      repoId: activeWorktree.repoId,
      executionHostId: activeWorktree.hostId,
      currentDisplayName: activeWorktree.displayName,
      currentIssue: activeWorktree.linkedIssue,
      reviewProvider: 'cnb',
      currentReview: linkedCnbPR ?? activeReview.number,
      currentComment: activeWorktree.comment,
      focus: 'pr',
      suppressHostedReviewRefresh: true,
      afterSave: async ({
        updates
      }: {
        updates?: { linkedPR?: unknown; linkedCnbPR?: unknown }
      }) => {
        const actionGeneration = reviewLinkActionGenerationRef.current + 1
        reviewLinkActionGenerationRef.current = actionGeneration
        const isActionCurrent = (): boolean =>
          reviewLinkScopeKeyRef.current === openedScopeKey &&
          reviewLinkActionGenerationRef.current === actionGeneration
        if (!isActionCurrent()) {
          return
        }
        const nextPR = updates?.linkedCnbPR
        if (typeof nextPR !== 'number') {
          return
        }
        await fetchHostedReviewForBranch(repo.path, branch, {
          repoId: repo.id,
          repoOwnerExecutionHostId: activeWorktree.hostId,
          linkedGitHubPR: null,
          linkedGitLabMR: null,
          linkedBitbucketPR: null,
          linkedAzureDevOpsPR: null,
          linkedGiteaPR: null,
          linkedCnbPR: nextPR
        })
      }
    })
  }, [
    activeReview,
    activeWorktree,
    activeWorktreeId,
    branch,
    fetchHostedReviewForBranch,
    linkedCnbPR,
    openModal,
    repo,
    reviewLinkScopeKey
  ])

  const openLinkPullRequestModal = useCallback(
    (currentPR: number) => {
      if (!activeWorktreeId || !activeWorktree) {
        return
      }
      const openedScopeKey = reviewLinkScopeKey
      openGitHubPRLinkModal({
        openModal,
        worktree: activeWorktree,
        worktreeId: activeWorktreeId,
        currentPR,
        suppressHostedReviewRefresh: true,
        afterLinked: async (linkedPRNumber) => {
          const actionGeneration = reviewLinkActionGenerationRef.current + 1
          reviewLinkActionGenerationRef.current = actionGeneration
          if (
            reviewLinkScopeKeyRef.current !== openedScopeKey ||
            reviewLinkActionGenerationRef.current !== actionGeneration
          ) {
            return
          }
          await refreshLinkedGitHubPullRequest(linkedPRNumber)
        }
      })
    },
    [
      activeWorktree,
      activeWorktreeId,
      openModal,
      refreshLinkedGitHubPullRequest,
      reviewLinkScopeKey
    ]
  )

  const openLinkGiteaReviewModal = useCallback(() => {
    if (!activeWorktreeId || !activeWorktree || !activeReview || !repo || !branch) {
      return
    }
    const openedScopeKey = reviewLinkScopeKey
    openModal('edit-meta', {
      worktreeId: activeWorktreeId,
      repoId: activeWorktree.repoId,
      executionHostId: activeWorktree.hostId,
      currentDisplayName: activeWorktree.displayName,
      currentIssue: activeWorktree.linkedIssue,
      reviewProvider: 'gitea',
      currentReview: linkedGiteaPR ?? activeReview.number,
      currentComment: activeWorktree.comment,
      focus: 'pr',
      suppressHostedReviewRefresh: true,
      afterSave: async ({
        updates
      }: {
        updates?: { linkedPR?: unknown; linkedGiteaPR?: unknown }
      }) => {
        const actionGeneration = reviewLinkActionGenerationRef.current + 1
        reviewLinkActionGenerationRef.current = actionGeneration
        const isActionCurrent = (): boolean =>
          reviewLinkScopeKeyRef.current === openedScopeKey &&
          reviewLinkActionGenerationRef.current === actionGeneration
        if (!isActionCurrent()) {
          return
        }
        const nextPR = updates?.linkedGiteaPR
        if (typeof nextPR !== 'number') {
          return
        }
        await fetchHostedReviewForBranch(repo.path, branch, {
          repoId: repo.id,
          repoOwnerExecutionHostId: activeWorktree.hostId,
          linkedGitHubPR: null,
          linkedGitLabMR: null,
          linkedBitbucketPR: null,
          linkedAzureDevOpsPR: null,
          linkedGiteaPR: nextPR
        })
      }
    })
  }, [
    activeReview,
    activeWorktree,
    activeWorktreeId,
    branch,
    fetchHostedReviewForBranch,
    linkedGiteaPR,
    openModal,
    repo,
    reviewLinkScopeKey
  ])

  const openLinkGiteeReviewModal = useCallback(() => {
    if (!activeWorktreeId || !activeWorktree || !activeReview || !repo || !branch) {
      return
    }
    const openedScopeKey = reviewLinkScopeKey
    openModal('edit-meta', {
      worktreeId: activeWorktreeId,
      repoId: activeWorktree.repoId,
      executionHostId: activeWorktree.hostId,
      currentDisplayName: activeWorktree.displayName,
      currentIssue: activeWorktree.linkedIssue,
      reviewProvider: 'gitee',
      currentReview: linkedGiteePR ?? activeReview.number,
      currentComment: activeWorktree.comment,
      focus: 'pr',
      suppressHostedReviewRefresh: true,
      afterSave: async ({
        updates
      }: {
        updates?: { linkedPR?: unknown; linkedGiteePR?: unknown }
      }) => {
        const actionGeneration = reviewLinkActionGenerationRef.current + 1
        reviewLinkActionGenerationRef.current = actionGeneration
        const isActionCurrent = (): boolean =>
          reviewLinkScopeKeyRef.current === openedScopeKey &&
          reviewLinkActionGenerationRef.current === actionGeneration
        if (!isActionCurrent()) {
          return
        }
        const nextPR = updates?.linkedGiteePR
        if (typeof nextPR !== 'number') {
          return
        }
        await fetchHostedReviewForBranch(repo.path, branch, {
          repoId: repo.id,
          repoOwnerExecutionHostId: activeWorktree.hostId,
          linkedGitHubPR: null,
          linkedGitLabMR: null,
          linkedBitbucketPR: null,
          linkedAzureDevOpsPR: null,
          linkedGiteePR: nextPR
        })
      }
    })
  }, [
    activeReview,
    activeWorktree,
    activeWorktreeId,
    branch,
    fetchHostedReviewForBranch,
    linkedGiteePR,
    openModal,
    repo,
    reviewLinkScopeKey
  ])

  const handleLinkAnotherReview = useCallback(() => {
    if (!activeWorktreeId || !activeWorktree || !activeReview || !repo || !branch) {
      return
    }
    if (activeReview.provider === 'github') {
      openLinkPullRequestModal(activeWorktree.linkedPR ?? activeReview.number)
      return
    }
    if (activeReview.provider === 'gitea') {
      openLinkGiteaReviewModal()
      return
    }
    if (activeReview.provider === 'gitee') {
      openLinkGiteeReviewModal()
      return
    }
    if (activeReview.provider === 'cnb') {
      openLinkCnbReviewModal()
      return
    }
    const openedScopeKey = reviewLinkScopeKey
    openModal('edit-meta', {
      worktreeId: activeWorktreeId,
      // Pin the dialog owner because workspace IDs can repeat across hosts.
      repoId: activeWorktree.repoId,
      executionHostId: activeWorktree.hostId,
      currentDisplayName: activeWorktree.displayName,
      currentIssue: activeWorktree.linkedIssue,
      reviewProvider: 'gitlab',
      currentReview: activeWorktree.linkedGitLabMR ?? activeReview.number,
      currentComment: activeWorktree.comment,
      focus: 'pr',
      suppressHostedReviewRefresh: true,
      afterSave: async ({
        updates
      }: {
        updates?: { linkedPR?: unknown; linkedGitLabMR?: unknown }
      }) => {
        const actionGeneration = reviewLinkActionGenerationRef.current + 1
        reviewLinkActionGenerationRef.current = actionGeneration
        const isActionCurrent = (): boolean =>
          reviewLinkScopeKeyRef.current === openedScopeKey &&
          reviewLinkActionGenerationRef.current === actionGeneration
        if (!isActionCurrent()) {
          return
        }
        const nextMR = updates?.linkedGitLabMR
        if (typeof nextMR !== 'number') {
          return
        }
        await fetchHostedReviewForBranch(repo.path, branch, {
          repoId: repo.id,
          repoOwnerExecutionHostId: activeWorktree.hostId,
          linkedGitHubPR: null,
          linkedGitLabMR: nextMR,
          linkedBitbucketPR: null,
          linkedAzureDevOpsPR: null,
          linkedGiteaPR: null
        })
      }
    })
  }, [
    activeReview,
    activeWorktree,
    activeWorktreeId,
    branch,
    fetchHostedReviewForBranch,
    openLinkCnbReviewModal,
    openLinkGiteeReviewModal,
    openLinkGiteaReviewModal,
    openModal,
    openLinkPullRequestModal,
    repo,
    reviewLinkScopeKey
  ])

  const handleLinkSuppressedPullRequest = useCallback(() => {
    if (linkedPR !== null || typeof suppressedGitHubPR !== 'number') {
      return
    }
    openLinkPullRequestModal(suppressedGitHubPR)
  }, [linkedPR, openLinkPullRequestModal, suppressedGitHubPR])

  return { handleUnlinkReview, handleLinkAnotherReview, handleLinkSuppressedPullRequest }
}
