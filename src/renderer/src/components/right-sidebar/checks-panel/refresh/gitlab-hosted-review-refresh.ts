import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { refreshHostedReviewCard } from '@/store/slices/hosted-review/hosted-review-card-refresh'
import type { HostedReviewInfo } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import type { ChecksPanelPollingState } from './use-checks-panel-polling'

export async function refreshGitLabHostedReviewAfterMutation(args: {
  activeGitLabReview: HostedReviewInfo | null
  repo: Repo
  branch: string
  worktree: Worktree | null | undefined
  fallbackGitHubPRNumber: number | null
  fetchHostedReviewForBranch: Parameters<typeof refreshHostedReviewCard>[0]
  fetchGitLabDetails: ChecksPanelPollingState['fetchGitLabDetails']
  isRequestCurrent: () => boolean
}): Promise<void> {
  const refreshedReview = await refreshHostedReviewCard(args.fetchHostedReviewForBranch, {
    repoPath: args.repo.path,
    repoId: args.repo.id,
    repoOwnerExecutionHostId: getRepoExecutionHostId(args.repo),
    branch: args.branch,
    currentHeadOid: args.worktree?.head ?? null,
    userRefresh: true,
    linkedGitHubPR: args.worktree?.linkedPR ?? null,
    fallbackGitHubPR: args.fallbackGitHubPRNumber,
    linkedGitLabMR: args.worktree?.linkedGitLabMR ?? null,
    linkedBitbucketPR: args.worktree?.linkedBitbucketPR ?? null,
    linkedAzureDevOpsPR: args.worktree?.linkedAzureDevOpsPR ?? null,
    linkedGiteaPR: args.worktree?.linkedGiteaPR ?? null,
    linkedCnbPR: args.worktree?.linkedCnbPR ?? null
  }).catch(() => null)
  const refreshedGitLabReview =
    refreshedReview?.provider === 'gitlab' ? refreshedReview : args.activeGitLabReview
  if (refreshedGitLabReview) {
    await args.fetchGitLabDetails({
      mrNumberOverride: refreshedGitLabReview.number,
      headShaOverride: refreshedGitLabReview.headSha,
      projectRefOverride: refreshedGitLabReview.gitlabProject,
      // Why: not commitAsCurrent — an old or fallback MR must not claim the review the panel now shows; the
      // result-key check lets details land only on the selected review, and a new selection loads its own.
      isRequestCurrent: args.isRequestCurrent
    })
  }
}
