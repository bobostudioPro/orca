import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { refreshHostedReviewCard } from '@/store/slices/hosted-review/hosted-review-card-refresh'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import type { GiteaDetailsFetcher } from './use-gitea-details-fetch'
import type { ChecksPanelContextState } from '../review-state/use-checks-panel-context-state'

type GiteaRefreshContext = Pick<
  ChecksPanelContextState,
  | 'activeGiteaReview'
  | 'fallbackGitHubPRNumber'
  | 'linkedAzureDevOpsPR'
  | 'linkedBitbucketPR'
  | 'linkedGiteaPR'
  | 'linkedGitLabMR'
  | 'linkedPR'
>

export async function refreshGiteaHostedReviewAfterMutation(args: {
  model: GiteaRefreshContext
  repo: Repo
  branch: string
  worktree: Worktree | null | undefined
  fetchHostedReviewForBranch: Parameters<typeof refreshHostedReviewCard>[0]
  fetchGiteaDetails: GiteaDetailsFetcher
  isRequestCurrent: () => boolean
}): Promise<void> {
  const model = args.model
  const refreshedReview = await refreshHostedReviewCard(args.fetchHostedReviewForBranch, {
    repoPath: args.repo.path,
    repoId: args.repo.id,
    repoOwnerExecutionHostId: getRepoExecutionHostId(args.repo),
    branch: args.branch,
    currentHeadOid: args.worktree?.head ?? null,
    userRefresh: true,
    linkedGitHubPR: model.linkedPR,
    fallbackGitHubPR: model.fallbackGitHubPRNumber,
    linkedGitLabMR: model.linkedGitLabMR,
    linkedBitbucketPR: model.linkedBitbucketPR,
    linkedAzureDevOpsPR: model.linkedAzureDevOpsPR,
    linkedGiteaPR: model.linkedGiteaPR
  }).catch(() => null)
  const refreshedGiteaReview =
    refreshedReview?.provider === 'gitea' ? refreshedReview : model.activeGiteaReview
  if (refreshedGiteaReview) {
    await args.fetchGiteaDetails({
      prNumberOverride: refreshedGiteaReview.number,
      headShaOverride: refreshedGiteaReview.headSha,
      isRequestCurrent: args.isRequestCurrent
    })
  }
}
