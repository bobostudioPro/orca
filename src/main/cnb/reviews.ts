import type {
  CnbCommentResult,
  CnbMutationResult,
  CnbPullRequestUpdate
} from '../../shared/cnb/cnb-types'
import type { HostedReviewExecutionOptions } from '../source-control/hosted-review-git-options'
import { getHostedReviewLocalGitOptions } from '../source-control/hosted-review-git-options'
import { cnbApiBaseUrlForRepo } from './auth-config'
import { requestJsonAtBase } from './api-request'
import { encodedCnbRepoPath, getCnbRepoRef } from './repository-ref'
import { parseCnbNumber } from './task-list-mappers'

type CnbMutationArgs = {
  repoPath: string
  prNumber: number
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}

async function repoContext(args: CnbMutationArgs) {
  const repo = await getCnbRepoRef(
    args.repoPath,
    args.connectionId,
    args.options ? getHostedReviewLocalGitOptions(args.options) : {}
  )
  if (!repo) {
    return null
  }
  return { repo, baseUrl: cnbApiBaseUrlForRepo(repo), number: args.prNumber }
}

export async function mergeCnbPullRequest(
  args: CnbMutationArgs & { method?: 'merge' | 'squash' | 'rebase' }
): Promise<CnbMutationResult> {
  const context = await repoContext(args)
  if (!context) {
    return { ok: false, error: 'CNB repository could not be resolved', errorCode: 'not_found' }
  }
  const mergeStyle = args.method === 'squash' || args.method === 'rebase' ? args.method : 'merge'
  const result = await requestJsonAtBase(
    context.baseUrl,
    `/${encodedCnbRepoPath(context.repo)}/-/pulls/${context.number}/merge`,
    { method: 'PUT', body: { merge_style: mergeStyle }, timeoutMs: 20_000 }
  )
  return result === null && mergeStyle
    ? { ok: false, error: 'CNB could not merge this pull request', errorCode: 'not_mergeable' }
    : { ok: true }
}

export async function updateCnbPullRequest(
  args: CnbMutationArgs & { updates: CnbPullRequestUpdate }
): Promise<CnbMutationResult> {
  const context = await repoContext(args)
  if (!context) {
    return { ok: false, error: 'CNB repository could not be resolved', errorCode: 'not_found' }
  }
  const kind = args.updates.target === 'issue' ? 'issues' : 'pulls'
  const body: Record<string, unknown> = {}
  if (args.updates.title) {
    body.title = args.updates.title
  }
  if (args.updates.state) {
    body.state = args.updates.state
  }
  const result = await requestJsonAtBase(
    context.baseUrl,
    `/${encodedCnbRepoPath(context.repo)}/-/${kind}/${context.number}`,
    { method: 'PATCH', body, timeoutMs: 15_000 }
  )
  return result
    ? { ok: true }
    : { ok: false, error: 'CNB could not update the work item', errorCode: 'unknown' }
}

export async function addCnbPullRequestComment(
  args: CnbMutationArgs & { body: string }
): Promise<CnbCommentResult> {
  const context = await repoContext(args)
  if (!context) {
    return { ok: false, error: 'CNB repository could not be resolved', errorCode: 'not_found' }
  }
  const raw = await requestJsonAtBase<{
    id?: string | number
    body?: string
    created_at?: string
    author?: { username?: string | null; avatar?: string | null }
  }>(context.baseUrl, `/${encodedCnbRepoPath(context.repo)}/-/pulls/${context.number}/comments`, {
    method: 'POST',
    body: { body: args.body },
    timeoutMs: 15_000
  })
  const id = parseCnbNumber(raw?.id)
  if (!raw || id === null) {
    return { ok: false, error: 'CNB could not add the comment', errorCode: 'unknown' }
  }
  return {
    ok: true,
    comment: {
      id,
      author: raw.author?.username ?? 'unknown',
      authorAvatarUrl: raw.author?.avatar ?? '',
      body: raw.body ?? args.body,
      createdAt: raw.created_at ?? new Date().toISOString(),
      url: `${context.repo.webBaseUrl}/${encodedCnbRepoPath(context.repo)}/-/pulls/${context.number}`
    }
  }
}
