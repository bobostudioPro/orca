import type { PRComment } from '../../shared/github/comments/comment-types'
import type {
  GiteePRFile,
  GiteeWorkItemDetails,
  GiteeWorkItemNumber,
  GiteeWorkItemType
} from '../../shared/gitee/gitee-types'
import { summarizeProviderChecks } from '../../shared/source-control/checks/provider-check-summary'
import type { HostedReviewExecutionOptions } from '../source-control/hosted-review-git-options'
import { readGiteeJson } from './api-request'
import {
  asArray,
  asBoolean,
  asNumber,
  asPullRequestNumber,
  asRecord,
  asString,
  asTrimmedString
} from './boundary'
import { getGiteeCommitChecks } from './checks'
import { giteeWorkItemUrl } from './repo-path'
import { resolveGiteeRepo } from './resolve-repo'
import type { GiteeRepoRef } from './repository-ref'
import {
  mapGiteeIssueState,
  mapGiteeLabels,
  mapGiteeMergeable,
  mapGiteePeople,
  mapGiteePullRequestState
} from './task-list-mappers'

type GiteeReadArgs = {
  repoPath: string
  prNumber: GiteeWorkItemNumber
  headSha?: string | null
  type?: GiteeWorkItemType
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}

const COMMENT_PAGE_LIMIT = 50
const COMMENT_MAX_PAGES = 5
const FILE_STATUS_VALUES = new Set<GiteePRFile['status']>([
  'added',
  'modified',
  'removed',
  'renamed',
  'copied',
  'changed',
  'unchanged'
])

function personName(value: unknown): string | null {
  const record = asRecord(value)
  return asTrimmedString(record?.login) ?? asTrimmedString(record?.name)
}

function dedupe(names: (string | null)[]): string[] {
  return [...new Set(names.filter((name): name is string => name !== null))]
}

export function mapGiteeComment(
  raw: unknown,
  repo: GiteeRepoRef,
  workItem: { type: GiteeWorkItemType; number: GiteeWorkItemNumber }
): PRComment | null {
  const record = asRecord(raw)
  const id = asNumber(record?.id)
  if (!record || id === null || !Number.isSafeInteger(id)) {
    return null
  }
  const user = asRecord(record.user)
  const path = asTrimmedString(record.path)
  return {
    id,
    author: personName(user) ?? 'unknown',
    authorAvatarUrl: asTrimmedString(user?.avatar_url) ?? '',
    body: asString(record.body) ?? '',
    createdAt: asTrimmedString(record.created_at) ?? '',
    url: asTrimmedString(record.html_url) ?? giteeWorkItemUrl(repo, workItem.type, workItem.number),
    ...(path ? { path } : {})
  }
}

async function readComments(
  repo: GiteeRepoRef,
  type: GiteeWorkItemType,
  number: GiteeWorkItemNumber
): Promise<PRComment[]> {
  const kind = type === 'pr' ? 'pulls' : 'issues'
  const path = `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}/${kind}/${encodeURIComponent(String(number))}/comments`
  const comments: PRComment[] = []
  for (let page = 1; page <= COMMENT_MAX_PAGES; page += 1) {
    const result = await readGiteeJson<unknown>(path, {
      searchParams: {
        page,
        per_page: COMMENT_PAGE_LIMIT,
        ...(type === 'pr' ? { comment_type: 'pr_comment' } : {})
      },
      allowNotFound: true
    })
    if (!result.ok || !Array.isArray(result.data)) {
      break
    }
    for (const raw of result.data) {
      const comment = mapGiteeComment(raw, repo, { type, number })
      if (comment) {
        comments.push(comment)
      }
    }
    if (result.data.length < COMMENT_PAGE_LIMIT) {
      break
    }
  }
  return comments
}

function normalizeGiteeFileStatus(
  status: string | null,
  patch: Record<string, unknown> | null
): GiteePRFile['status'] {
  const normalized = status?.toLowerCase()
  if (normalized && FILE_STATUS_VALUES.has(normalized as GiteePRFile['status'])) {
    return normalized as GiteePRFile['status']
  }
  if (asBoolean(patch?.deleted_file) === true) {
    return 'removed'
  }
  if (asBoolean(patch?.new_file) === true) {
    return 'added'
  }
  if (asBoolean(patch?.renamed_file) === true) {
    return 'renamed'
  }
  return 'modified'
}

export function mapGiteePullRequestFile(raw: unknown): GiteePRFile | null {
  const record = asRecord(raw)
  if (!record) {
    return null
  }
  const patchRecord = asRecord(record.patch)
  const path =
    asTrimmedString(record.filename) ??
    asTrimmedString(record.new_path) ??
    asTrimmedString(patchRecord?.new_path)
  if (!path) {
    return null
  }
  const oldPath = asTrimmedString(record.old_path) ?? asTrimmedString(patchRecord?.old_path)
  const patch = asString(record.patch) ?? asTrimmedString(patchRecord?.diff)
  return {
    path,
    ...(oldPath && oldPath !== path ? { oldPath } : {}),
    status: normalizeGiteeFileStatus(asTrimmedString(record.status), patchRecord),
    additions: asNumber(record.additions) ?? 0,
    deletions: asNumber(record.deletions) ?? 0,
    ...(patch ? { patch } : {})
  }
}

export async function getGiteePullRequestFiles(args: {
  repoPath: string
  prNumber: GiteeWorkItemNumber
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}): Promise<GiteePRFile[]> {
  const number = asPullRequestNumber(args.prNumber)
  if (number === null) {
    throw new Error('A Gitee pull request number is required.')
  }
  const resolved = await resolveGiteeRepo(args)
  if (!resolved) {
    throw new Error('Gitee repository could not be resolved')
  }
  const result = await readGiteeJson<unknown>(`/repos/${resolved.repoPath}/pulls/${number}/files`, {
    timeoutMs: 15_000
  })
  if (!result.ok) {
    throw new Error(result.message || 'Gitee pull request files could not be read')
  }
  if (!Array.isArray(result.data)) {
    throw new Error('Gitee returned an invalid pull request file list')
  }
  return result.data
    .map(mapGiteePullRequestFile)
    .filter((file): file is GiteePRFile => file !== null)
}

function issueAssignees(issue: Record<string, unknown>): string[] {
  const collaborators = asArray(issue.collaborators).map(personName)
  return dedupe([personName(issue.assignee), ...collaborators])
}

function branchRef(value: unknown): string | null {
  if (typeof value === 'string') {
    // Older responses flatten the head/base to `owner:branch`.
    return asTrimmedString(value.includes(':') ? value.slice(value.indexOf(':') + 1) : value)
  }
  const record = asRecord(value)
  return asTrimmedString(record?.ref)
}

export async function getGiteeWorkItemDetails(args: GiteeReadArgs): Promise<GiteeWorkItemDetails> {
  const resolved = await resolveGiteeRepo(args)
  if (!resolved) {
    throw new Error('Gitee repository could not be resolved')
  }
  const { repo, repoPath } = resolved
  const type = args.type ?? 'pr'
  const comments = await readComments(repo, type, args.prNumber)

  if (type === 'issue') {
    const result = await readGiteeJson<unknown>(
      `/repos/${repoPath}/issues/${encodeURIComponent(String(args.prNumber))}`
    )
    if (!result.ok) {
      throw new Error(result.message || 'The issue was not found on Gitee')
    }
    const issue = asRecord(result.data)
    if (!issue) {
      throw new Error('The issue was not found on Gitee')
    }
    const number = asTrimmedString(issue.number) ?? String(args.prNumber)
    const assignees = issueAssignees(issue)
    return {
      type: 'issue',
      number,
      title: asTrimmedString(issue.title) ?? '',
      state: mapGiteeIssueState(issue.state),
      body: asString(issue.body) ?? '',
      author: personName(issue.user),
      authorAvatarUrl: asTrimmedString(asRecord(issue.user)?.avatar_url),
      createdAt: asTrimmedString(issue.created_at) ?? '',
      updatedAt: asTrimmedString(issue.updated_at) ?? '',
      url: asTrimmedString(issue.html_url) ?? giteeWorkItemUrl(repo, 'issue', number),
      labels: mapGiteeLabels(issue.labels),
      ...(assignees.length > 0 ? { assignees } : {}),
      checks: [],
      checksSummary: summarizeProviderChecks([]),
      comments
    }
  }

  const number = asPullRequestNumber(args.prNumber)
  if (number === null) {
    throw new Error('A Gitee pull request number is required.')
  }
  const result = await readGiteeJson<unknown>(`/repos/${repoPath}/pulls/${number}`)
  if (!result.ok) {
    throw new Error(result.message || 'The pull request was not found on Gitee')
  }
  const pull = asRecord(result.data)
  if (!pull) {
    throw new Error('The pull request was not found on Gitee')
  }
  const head = asRecord(pull.head)
  const headSha = args.headSha?.trim() || asTrimmedString(head?.sha) || undefined
  const checksRead = await getGiteeCommitChecks(repo, headSha)
  const reviewers = mapGiteePeople(pull.assignees)
  const assignees = dedupe([personName(pull.assignee), ...mapGiteePeople(pull.testers)])
  const headRef = branchRef(pull.head)
  const baseRef = branchRef(pull.base)
  return {
    type: 'pr',
    number,
    title: asTrimmedString(pull.title) ?? '',
    state: mapGiteePullRequestState(pull),
    body: asString(pull.body) ?? '',
    author: personName(pull.user),
    authorAvatarUrl: asTrimmedString(asRecord(pull.user)?.avatar_url),
    createdAt: asTrimmedString(pull.created_at) ?? '',
    updatedAt: asTrimmedString(pull.updated_at) ?? '',
    url: asTrimmedString(pull.html_url) ?? giteeWorkItemUrl(repo, 'pr', number),
    labels: mapGiteeLabels(pull.labels),
    ...(assignees.length > 0 ? { assignees } : {}),
    ...(reviewers.length > 0 ? { reviewers } : {}),
    ...(headRef ? { headRef } : {}),
    ...(baseRef ? { baseRef } : {}),
    mergeable: mapGiteeMergeable(pull),
    ...(headSha ? { headSha } : {}),
    checks: checksRead.checks,
    checksSummary: checksRead.checksSummary,
    comments
  }
}
