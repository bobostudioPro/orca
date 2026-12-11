import type { GiteeRepoRef } from './repository-ref'
import type { GiteeWorkItemNumber, GiteeWorkItemType } from '../../shared/gitee/gitee-types'

export function encodedGiteeRepoPath(repo: GiteeRepoRef): string {
  return `${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}`
}

export function giteeWorkItemUrl(
  repo: GiteeRepoRef,
  type: GiteeWorkItemType,
  number: GiteeWorkItemNumber
): string {
  const kind = type === 'pr' ? 'pulls' : 'issues'
  return `${repo.webBaseUrl}/${encodedGiteeRepoPath(repo)}/${kind}/${encodeURIComponent(String(number))}`
}
