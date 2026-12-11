import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { refreshHostedReviewCard } from '@/store/slices/hosted-review/hosted-review-card-refresh'
import type { HostedReviewInfo } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import type { WorkItemDetailsFetcher } from './use-work-item-details-fetch'

export async function refreshWorkItemHostedReviewAfterMutation(args: {
  provider: 'gitea' | 'gitee' | 'cnb'
  activeReview: HostedReviewInfo | null
  repo: Repo
  branch: string
  worktree: Worktree | null | undefined
  fallbackGitHubPRNumber: number | null
  fetchHostedReviewForBranch: Parameters<typeof refreshHostedReviewCard>[0]
  fetchDetails: WorkItemDetailsFetcher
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
    linkedGiteePR: args.worktree?.linkedGiteePR ?? null,
    linkedCnbPR: args.worktree?.linkedCnbPR ?? null
  }).catch(() => null)
  const refreshedProviderReview =
    refreshedReview?.provider === args.provider ? refreshedReview : args.activeReview
  if (refreshedProviderReview) {
    await args.fetchDetails({
      prNumberOverride: refreshedProviderReview.number,
      headShaOverride: refreshedProviderReview.headSha,
      isRequestCurrent: args.isRequestCurrent
    })
  }
}
