import type { PRComment } from '../../shared/github/comments/comment-types'
import type { GiteaPRFile, GiteaWorkItemDetails } from '../../shared/gitea/gitea-types'
import { summarizeGiteaChecks } from '../../shared/source-control/checks/gitea/gitea-commit-status-checks'
import type { HostedReviewExecutionOptions } from '../source-control/hosted-review-git-options'
import { requestJsonAtBase } from './api-request'
import { getGiteaCommitChecks } from './commit-checks'
import {
  mapGiteaMergeable,
  mapGiteaPullRequestState,
  type RawGiteaPullRequest
} from './pull-request-mappers'
import { mapLabels, type RawGiteaIssue } from './task-list-mappers'
import { resolveGiteaRepo } from './resolve-repo'
import type { GiteaRepoRef } from './repository-ref'

export type RawGiteaIssueComment = {
  id?: number
  body?: string
  html_url?: string
  created_at?: string
  user?: { login?: string | null; full_name?: string | null; avatar_url?: string | null } | null
}

type GiteaReadArgs = {
  repoPath: string
  prNumber: number
  headSha?: string | null
  type?: 'pr' | 'issue'
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}

const COMMENT_PAGE_LIMIT = 50
const COMMENT_MAX_PAGES = 5

function personNames(
  people: { login?: string | null; full_name?: string | null }[] | null | undefined
): string[] {
  return (people ?? []).map((person) => person.login ?? person.full_name ?? '').filter(Boolean)
}

export function mapGiteaComment(
  raw: RawGiteaIssueComment,
  repo: GiteaRepoRef,
  prNumber: number
): PRComment | null {
  if (typeof raw.id !== 'number') {
    return null
  }
  return {
    id: raw.id,
    author: raw.user?.login ?? raw.user?.full_name ?? 'unknown',
    authorAvatarUrl: raw.user?.avatar_url ?? '',
    body: raw.body ?? '',
    createdAt: raw.created_at ?? '',
    url:
      raw.html_url ??
      `${repo.webBaseUrl}/${repo.owner}/${repo.repo}/issues/${prNumber}#issuecomment-${raw.id}`
  }
}

async function readComments(
  baseUrl: string,
  repoPath: string,
  prNumber: number,
  repo: GiteaRepoRef
): Promise<PRComment[]> {
  const comments: PRComment[] = []
  for (let page = 1; page <= COMMENT_MAX_PAGES; page++) {
    const list = await requestJsonAtBase<RawGiteaIssueComment[]>(
      baseUrl,
      `/repos/${repoPath}/issues/${prNumber}/comments`,
      { searchParams: { page, limit: COMMENT_PAGE_LIMIT } }
    )
    if (!Array.isArray(list)) {
      break
    }
    for (const raw of list) {
      const comment = mapGiteaComment(raw, repo, prNumber)
      if (comment) {
        comments.push(comment)
      }
    }
    if (list.length < COMMENT_PAGE_LIMIT) {
      break
    }
  }
  return comments
}

type RawGiteaPRFile = {
  filename?: string
  previous_filename?: string
  status?: string
  additions?: number
  deletions?: number
  patch?: string
}

const FILE_PAGE_LIMIT = 100
const FILE_MAX_PAGES = 10

const FILE_STATUS_MAP: Record<string, GiteaPRFile['status']> = {
  added: 'added',
  removed: 'removed',
  renamed: 'renamed',
  copied: 'copied',
  changed: 'changed',
  unchanged: 'unchanged'
}

function mapGiteaPRFileStatus(status: string | undefined): GiteaPRFile['status'] {
  return FILE_STATUS_MAP[status?.trim().toLowerCase() ?? ''] ?? 'modified'
}

export async function getGiteaPullRequestFiles(args: {
  repoPath: string
  prNumber: number
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}): Promise<GiteaPRFile[]> {
  const resolved = await resolveGiteaRepo(args)
  if (!resolved) {
    throw new Error('Gitea / Forgejo repository could not be resolved')
  }
  const { baseUrl, repoPath } = resolved
  const files: GiteaPRFile[] = []
  for (let page = 1; page <= FILE_MAX_PAGES; page++) {
    const list = await requestJsonAtBase<RawGiteaPRFile[]>(
      baseUrl,
      `/repos/${repoPath}/pulls/${args.prNumber}/files`,
      { searchParams: { page, limit: FILE_PAGE_LIMIT } }
    )
    if (!Array.isArray(list)) {
      break
    }
    for (const raw of list) {
      const path = raw.filename?.trim()
      if (!path) {
        continue
      }
      files.push({
        path,
        ...(raw.previous_filename ? { oldPath: raw.previous_filename } : {}),
        status: mapGiteaPRFileStatus(raw.status),
        additions: raw.additions ?? 0,
        deletions: raw.deletions ?? 0,
        ...(raw.patch ? { patch: raw.patch } : {})
      })
    }
    if (list.length < FILE_PAGE_LIMIT) {
      break
    }
  }
  return files
}

export async function getGiteaWorkItemDetails(args: GiteaReadArgs): Promise<GiteaWorkItemDetails> {
  const resolved = await resolveGiteaRepo(args)
  if (!resolved) {
    throw new Error('Gitea / Forgejo repository could not be resolved')
  }
  const { repo, baseUrl, repoPath } = resolved
  const comments = await readComments(baseUrl, repoPath, args.prNumber, repo)
  if (args.type === 'issue') {
    const issue = await requestJsonAtBase<RawGiteaIssue>(
      baseUrl,
      `/repos/${repoPath}/issues/${args.prNumber}`
    )
    if (!issue) {
      throw new Error('The issue was not found on Gitea / Forgejo')
    }
    const issueAssignees = personNames(issue.assignees)
    return {
      number: args.prNumber,
      type: 'issue',
      title: issue.title ?? '',
      state: issue.state?.trim().toLowerCase() === 'closed' ? 'closed' : 'open',
      body: issue.body ?? '',
      author: issue.user?.login ?? issue.user?.full_name ?? null,
      authorAvatarUrl: issue.user?.avatar_url ?? null,
      createdAt: issue.created_at ?? '',
      updatedAt: issue.updated_at ?? '',
      url: issue.html_url ?? '',
      labels: mapLabels(issue.labels),
      ...(issueAssignees.length > 0 ? { assignees: issueAssignees } : {}),
      checks: [],
      checksSummary: summarizeGiteaChecks([]),
      comments
    }
  }
  const pr = await requestJsonAtBase<RawGiteaPullRequest>(
    baseUrl,
    `/repos/${repoPath}/pulls/${args.prNumber}`
  )
  if (!pr) {
    throw new Error('The pull request was not found on Gitea / Forgejo')
  }
  const headSha = args.headSha?.trim() || pr.head?.sha?.trim() || undefined
  const checksRead = await getGiteaCommitChecks(repo, headSha)
  if (checksRead.checks === null) {
    throw new Error('Gitea / Forgejo commit statuses are unavailable')
  }
  const reviewers = personNames(pr.requested_reviewers)
  const assignees = personNames(pr.assignees)
  return {
    number: args.prNumber,
    type: 'pr',
    title: pr.title ?? '',
    state: mapGiteaPullRequestState(pr),
    body: pr.body ?? '',
    author: pr.user?.login ?? pr.user?.full_name ?? null,
    authorAvatarUrl: pr.user?.avatar_url ?? null,
    createdAt: pr.created_at ?? '',
    updatedAt: pr.updated_at ?? '',
    url: pr.html_url ?? '',
    labels: mapLabels(pr.labels),
    ...(assignees.length > 0 ? { assignees } : {}),
    ...(reviewers.length > 0 ? { reviewers } : {}),
    ...(pr.head?.ref ? { headRef: pr.head.ref } : {}),
    ...(pr.base?.ref ? { baseRef: pr.base.ref } : {}),
    mergeable: mapGiteaMergeable(pr),
    ...(headSha ? { headSha } : {}),
    checks: checksRead.checks,
    checksSummary: checksRead.checksSummary ?? summarizeGiteaChecks(checksRead.checks),
    comments
  }
}
