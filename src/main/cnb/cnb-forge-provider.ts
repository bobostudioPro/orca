import type {
  ForgeProvider,
  ForgeProviderRepositoryContext
} from '../source-control/forge-provider'
import { mapCnbReview } from '../source-control/forge-review-mappers'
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

export const cnbForgeProvider = {
  id: 'cnb',
  supportsReviewCreation: false,
  resolveRepository: async (context) =>
    (await import('./client')).getCnbRepoSlug(
      context.repoPath,
      connectionId(context),
      ...executionArgs(context)
    ),
  async getReviewForBranch(input) {
    const { getCnbPullRequestForBranch } = await import('./client')
    const pr = await getCnbPullRequestForBranch(
      input.repoPath,
      input.branch,
      input.linkedReviewNumber ?? null,
      connectionId(input),
      ...executionArgs(input)
    )
    return pr ? mapCnbReview(pr) : null
  },
  async getReviewByNumber(input) {
    const { getCnbPullRequestForBranch } = await import('./client')
    const pr = await getCnbPullRequestForBranch(
      input.repoPath,
      '',
      input.number,
      connectionId(input),
      ...executionArgs(input)
    )
    return pr ? mapCnbReview(pr) : null
  }
} satisfies ForgeProvider
