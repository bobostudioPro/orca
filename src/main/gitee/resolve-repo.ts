import type { HostedReviewExecutionOptions } from '../source-control/hosted-review-git-options'
import { getHostedReviewLocalGitOptions } from '../source-control/hosted-review-git-options'
import { encodedGiteeRepoPath } from './repo-path'
import { getGiteeRepoRef, type GiteeRepoRef } from './repository-ref'

export type ResolvedGiteeRepo = {
  repo: GiteeRepoRef
  repoPath: string
}

export async function resolveGiteeRepo(args: {
  repoPath: string
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}): Promise<ResolvedGiteeRepo | null> {
  const repo = await getGiteeRepoRef(
    args.repoPath,
    args.connectionId,
    getHostedReviewLocalGitOptions(args.options ?? {})
  )
  return repo ? { repo, repoPath: encodedGiteeRepoPath(repo) } : null
}
