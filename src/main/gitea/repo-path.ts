import type { GiteaRepoRef } from './repository-ref'

export function encodedGiteaRepoPath(repo: GiteaRepoRef): string {
  return `${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}`
}
