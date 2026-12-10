import type { PRComment } from '../../shared/github/comments/comment-types'
import type { CnbPRFile, CnbWorkItemDetails } from '../../shared/cnb/cnb-types'
import { summarizeGiteaChecks } from '../../shared/source-control/checks/gitea/gitea-commit-status-checks'
import type { HostedReviewExecutionOptions } from '../source-control/hosted-review-git-options'
import { getHostedReviewLocalGitOptions } from '../source-control/hosted-review-git-options'
import { cnbApiBaseUrlForRepo } from './auth-config'
import { requestJsonAtBase } from './api-request'
import {
  mapCnbIssueRow,
  mapCnbPullRequestRow,
  parseCnbNumber,
  type RawCnbIssue,
  type RawCnbPullRequest
} from './task-list-mappers'
import { encodedCnbRepoPath, getCnbRepoRef, type CnbRepoRef } from './repository-ref'

type CnbReadArgs = {
  repoPath: string
  prNumber: number
  type?: 'pr' | 'issue'
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}

type RawCnbComment = {
  id?: string | number
  body?: string
  created_at?: string
  author?: { username?: string | null; nickname?: string | null; avatar?: string | null } | null
}

type RawCnbFile = {
  filename?: string
  status?: string
  additions?: number
  deletions?: number
  patch?: string
}

async function resolveRepo(
  args: CnbReadArgs
): Promise<{ repo: CnbRepoRef; baseUrl: string } | null> {
  const repo = await getCnbRepoRef(
    args.repoPath,
    args.connectionId,
    args.options ? getHostedReviewLocalGitOptions(args.options) : {}
  )
  if (!repo) {
    return null
  }
  return { repo, baseUrl: cnbApiBaseUrlForRepo(repo) }
}

export async function getCnbPullRequestFiles(args: {
  repoPath: string
  prNumber: number
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}): Promise<CnbPRFile[]> {
  const resolved = await resolveRepo(args)
  if (!resolved) {
    throw new Error('CNB repository could not be resolved')
  }
  const list = await requestJsonAtBase<RawCnbFile[]>(
    resolved.baseUrl,
    `/${encodedCnbRepoPath(resolved.repo)}/-/pulls/${args.prNumber}/files`,
    { timeoutMs: 15_000 }
  )
  const files: CnbPRFile[] = []
  for (const file of Array.isArray(list) ? list : []) {
    const path = file.filename?.trim()
    if (!path) {
      continue
    }
    const status = file.status?.trim().toLowerCase()
    files.push({
      path,
      status:
        status === 'added' || status === 'removed' || status === 'renamed' || status === 'copied'
          ? status
          : 'modified',
      additions: file.additions ?? 0,
      deletions: file.deletions ?? 0,
      ...(file.patch ? { patch: file.patch } : {})
    })
  }
  return files
}

function mapComment(raw: RawCnbComment, number: number, repo: CnbRepoRef): PRComment | null {
  const id = parseCnbNumber(raw.id)
  if (id === null) {
    return null
  }
  return {
    id,
    author: raw.author?.username ?? raw.author?.nickname ?? 'unknown',
    authorAvatarUrl: raw.author?.avatar ?? '',
    body: raw.body ?? '',
    createdAt: raw.created_at ?? '',
    url: `${repo.webBaseUrl}/${encodedCnbRepoPath(repo)}/-/issues/${number}#comment-${id}`
  }
}

export async function getCnbWorkItemDetails(args: CnbReadArgs): Promise<CnbWorkItemDetails> {
  const resolved = await resolveRepo(args)
  if (!resolved) {
    throw new Error('CNB repository could not be resolved')
  }
  const { repo, baseUrl } = resolved
  const kind = args.type === 'issue' ? 'issues' : 'pulls'
  const path = `/${encodedCnbRepoPath(repo)}/-/${kind}/${args.prNumber}`
  const commentsPath = `/${encodedCnbRepoPath(repo)}/-/${kind}/${args.prNumber}/comments`
  const commentsRaw = await requestJsonAtBase<RawCnbComment[]>(baseUrl, commentsPath, {
    timeoutMs: 15_000
  })
  const comments = (Array.isArray(commentsRaw) ? commentsRaw : [])
    .map((comment) => mapComment(comment, args.prNumber, repo))
    .filter((comment): comment is PRComment => comment !== null)
  if (args.type === 'issue') {
    const issue = await requestJsonAtBase<RawCnbIssue>(baseUrl, path, { timeoutMs: 15_000 }, true)
    const mapped = issue ? mapCnbIssueRow(issue, repo) : null
    if (!mapped) {
      throw new Error('The issue was not found on CNB')
    }
    return {
      number: mapped.number,
      type: 'issue',
      title: mapped.title,
      state: mapped.state,
      body: issue?.body ?? '',
      author: mapped.author,
      authorAvatarUrl: mapped.authorAvatarUrl,
      createdAt: issue?.created_at ?? '',
      updatedAt: mapped.updatedAt,
      url: mapped.url,
      labels: mapped.labels,
      checks: [],
      checksSummary: {
        state: 'none',
        total: 0,
        passed: 0,
        failed: 0,
        pending: 0,
        neutral: 0
      },
      comments
    }
  }
  const pull = await requestJsonAtBase<RawCnbPullRequest>(
    baseUrl,
    path,
    { timeoutMs: 15_000 },
    true
  )
  const mapped = pull ? mapCnbPullRequestRow(pull, repo) : null
  if (!mapped) {
    throw new Error('The pull request was not found on CNB')
  }
  return {
    number: mapped.number,
    type: 'pr',
    title: mapped.title,
    state: mapped.state,
    body: pull?.body ?? '',
    author: mapped.author,
    authorAvatarUrl: mapped.authorAvatarUrl,
    createdAt: pull?.created_at ?? '',
    updatedAt: mapped.updatedAt,
    url: mapped.url,
    labels: mapped.labels,
    reviewers: mapped.reviewers,
    headRef: mapped.headRef,
    baseRef: pull?.base?.ref ?? undefined,
    mergeable: mapped.mergeable,
    headSha: mapped.headSha,
    checks: [],
    checksSummary: summarizeGiteaChecks([]),
    comments
  }
}
