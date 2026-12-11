import type {
  ForgeProvider,
  ForgeProviderRepositoryContext
} from '../source-control/forge-provider'
import { mapGiteeReview } from '../source-control/forge-review-mappers'
import { hostedReviewSshConnectionId } from '../source-control/hosted-review-execution-host'
import {
  getHostedReviewLocalGitOptions,
  hasHostedReviewLocalGitOptions
} from '../source-control/hosted-review-git-options'

function connectionId(context: ForgeProviderRepositoryContext): string | null {
  return hostedReviewSshConnectionId(context.executionHostId)
}

function executionArgs(context: ForgeProviderRepositoryContext) {
  return hasHostedReviewLocalGitOptions(context)
    ? [{ localGitExecOptions: getHostedReviewLocalGitOptions(context) }]
    : []
}

export const giteeForgeProvider = {
  id: 'gitee',
  supportsReviewCreation: false,
  resolveRepository: async (context) =>
    (await import('./client')).getGiteeRepoSlug(
      context.repoPath,
      connectionId(context),
      ...executionArgs(context)
    ),
  async getReviewForBranch(input) {
    const { getGiteePullRequestForBranchOrThrow } = await import('./client')
    const pr = await getGiteePullRequestForBranchOrThrow(
      input.repoPath,
      input.branch,
      input.linkedReviewNumber ?? null,
      connectionId(input),
      ...executionArgs(input)
    )
    return pr ? mapGiteeReview(pr) : null
  },
  async getReviewByNumber(input) {
    const { getGiteePullRequest } = await import('./client')
    const pr = await getGiteePullRequest(
      input.repoPath,
      input.number,
      connectionId(input),
      ...executionArgs(input)
    )
    return pr ? mapGiteeReview(pr) : null
  }
} satisfies ForgeProvider
