import type { HostedReviewExecutionOptions } from '../source-control/hosted-review-git-options'
import { giteaApiBaseUrlForRepo } from './auth-config'
import { encodedGiteaRepoPath } from './repo-path'
import { getGiteaRepoRef, type GiteaRepoRef } from './repository-ref'
import { getHostedReviewLocalGitOptions } from '../source-control/hosted-review-git-options'

export async function resolveGiteaRepo(args: {
  repoPath: string
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}): Promise<{ repo: GiteaRepoRef; baseUrl: string; repoPath: string } | null> {
  const repo = await getGiteaRepoRef(
    args.repoPath,
    args.connectionId,
    getHostedReviewLocalGitOptions(args.options ?? {})
  )
  return repo
    ? { repo, baseUrl: giteaApiBaseUrlForRepo(repo), repoPath: encodedGiteaRepoPath(repo) }
    : null
}
