import { isDefaultGitHubHost } from '../../../../shared/github/repositories/repository-identity-key'
import type { GitHubRepositoryIdentity as OwnerRepo } from '../../../../shared/github/repositories/repository-identity'
import { ghExecFileAsync } from '../../../git/command-runner/hosted-cli/gh-exec-file'
import type { GitHubRepoExecOptions } from '../../repositories/github-api-repository'

const CACHE_TTL_MS = 10 * 60 * 1000
const cache = new Map<string, { value: OwnerRepo; expiresAt: number }>()

/** GitHub search indexes the canonical name; git remotes can keep a pre-rename owner/repo. */
export async function canonicalGitHubSearchRepo(
  ownerRepo: OwnerRepo,
  options: GitHubRepoExecOptions
): Promise<OwnerRepo> {
  if (!isDefaultGitHubHost(ownerRepo.host ?? options.host)) {
    return ownerRepo
  }
  const key = `${ownerRepo.owner}/${ownerRepo.repo}`.toLowerCase()
  const cached = cache.get(key)
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value
  }
  try {
    const { stdout } = await ghExecFileAsync(
      ['repo', 'view', `${ownerRepo.owner}/${ownerRepo.repo}`, '--json', 'nameWithOwner'],
      options
    )
    const nameWithOwner = (JSON.parse(stdout) as { nameWithOwner?: string }).nameWithOwner?.trim()
    const [owner, repo] = nameWithOwner?.split('/') ?? []
    if (owner && repo) {
      const value: OwnerRepo = {
        owner,
        repo,
        ...(ownerRepo.host ? { host: ownerRepo.host } : {})
      }
      cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
      return value
    }
  } catch {
    // Keep the git-remote spelling when gh cannot resolve a rename.
  }
  return ownerRepo
}
