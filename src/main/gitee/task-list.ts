import type {
  GiteePRCheckSummary,
  GiteePullRequestState,
  GiteeTaskListError,
  GiteeTaskListResult,
  GiteeWorkItem
} from '../../shared/gitee/gitee-types'
import { mapSettledWithConcurrency } from '../../shared/concurrency/map-with-concurrency'
import {
  getHostedReviewLocalGitOptions,
  type HostedReviewExecutionOptions
} from '../source-control/hosted-review-git-options'
import { readGiteeJson } from './api-request'
import { getGiteeCommitChecks } from './checks'
import { mapGiteeIssueRow, mapGiteePullRequestRow } from './task-list-mappers'
import { getGiteeRepoRef, type GiteeRepoRef } from './repository-ref'
import { encodedGiteeRepoPath } from './repo-path'

const TASK_LIST_TIMEOUT_MS = 15_000
const CHECK_CONCURRENCY = 4
const MAX_CHECK_ITEMS = 50

type GiteeTaskListArgs = {
  repoPath: string
  page?: number
  limit?: number
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}

type GiteePullRequestListArgs = GiteeTaskListArgs & {
  state?: GiteePullRequestState
}

type GiteeIssueListArgs = GiteeTaskListArgs & {
  state?: GiteePullRequestState
}

type ListPage = { data: unknown[] | null; error?: GiteeTaskListError }

function listError(status: number, message: string): GiteeTaskListError {
  if (status === 401) {
    return { type: 'auth_required', message: 'Gitee authentication is required.' }
  }
  if (status === 403) {
    return { type: 'forbidden', message: 'The Gitee token lacks access to this repository.' }
  }
  if (status === 404) {
    return { type: 'not_found', message: 'The Gitee repository was not found.' }
  }
  if (status === 0) {
    return { type: 'unreachable', message: message || 'Could not reach Gitee.' }
  }
  return { type: 'unknown', message: message || `Gitee request failed (HTTP ${status}).` }
}

function pageLimit(value: number | undefined): number {
  return Math.min(Math.max(value ?? 50, 1), 100)
}

async function resolveRepo(
  args: GiteeTaskListArgs
): Promise<{ repo: GiteeRepoRef; repoPath: string } | null> {
  const repo = await getGiteeRepoRef(
    args.repoPath,
    args.connectionId,
    getHostedReviewLocalGitOptions(args.options ?? {})
  )
  return repo ? { repo, repoPath: encodedGiteeRepoPath(repo) } : null
}

async function readListPage(
  path: string,
  searchParams: Record<string, string | number>
): Promise<ListPage> {
  const result = await readGiteeJson<unknown>(path, {
    searchParams,
    timeoutMs: TASK_LIST_TIMEOUT_MS
  })
  if (!result.ok) {
    return { data: null, error: listError(result.status, result.message) }
  }
  if (!Array.isArray(result.data)) {
    return { data: null, error: { type: 'unknown', message: 'Gitee returned an invalid list.' } }
  }
  return { data: result.data }
}

export async function listGiteePullRequests(
  args: GiteePullRequestListArgs
): Promise<GiteeTaskListResult> {
  const page = args.page ?? 1
  const limit = pageLimit(args.limit)
  const resolved = await resolveRepo(args)
  if (!resolved) {
    return { items: [], page, limit, hasMore: false }
  }
  const result = await readListPage(`/repos/${resolved.repoPath}/pulls`, {
    state: args.state ?? 'open',
    sort: 'updated',
    direction: 'desc',
    page,
    per_page: limit
  })
  if (result.error || result.data === null) {
    return {
      items: [],
      page,
      limit,
      hasMore: false,
      ...(result.error ? { error: result.error } : {})
    }
  }
  const items: GiteeWorkItem[] = result.data.flatMap((raw) => mapGiteePullRequestRow(raw) ?? [])
  return { items, page, limit, hasMore: result.data.length === limit }
}

export async function listGiteeIssues(args: GiteeIssueListArgs): Promise<GiteeTaskListResult> {
  const page = args.page ?? 1
  const limit = pageLimit(args.limit)
  const resolved = await resolveRepo(args)
  if (!resolved) {
    return { items: [], page, limit, hasMore: false }
  }
  const result = await readListPage(`/repos/${resolved.repoPath}/issues`, {
    // Gitee issues have no merged state, so a shared PR filter collapses to all.
    state: args.state === 'merged' ? 'all' : (args.state ?? 'open'),
    sort: 'updated',
    direction: 'desc',
    page,
    per_page: limit
  })
  if (result.error || result.data === null) {
    return {
      items: [],
      page,
      limit,
      hasMore: false,
      ...(result.error ? { error: result.error } : {})
    }
  }
  const items: GiteeWorkItem[] = result.data.flatMap((raw) => mapGiteeIssueRow(raw) ?? [])
  return { items, page, limit, hasMore: result.data.length === limit }
}

/** Bounded batch hydration for the PR checks column; failures leave that row's pill neutral. */
export async function getGiteePRCheckSummaries(args: {
  repoPath: string
  items: { number: number; headSha?: string | null }[]
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}): Promise<GiteePRCheckSummary[]> {
  const resolved = await resolveRepo(args)
  if (!resolved) {
    return []
  }
  const reads = await mapSettledWithConcurrency(
    args.items.slice(0, MAX_CHECK_ITEMS),
    CHECK_CONCURRENCY,
    async (item): Promise<GiteePRCheckSummary | null> => {
      const headSha = item.headSha?.trim()
      if (!headSha) {
        return null
      }
      try {
        const read = await getGiteeCommitChecks(resolved.repo, headSha)
        return {
          number: item.number,
          status: read.status,
          ...(read.checksSummary ? { checksSummary: read.checksSummary } : {})
        }
      } catch {
        return null
      }
    }
  )
  return reads
    .filter((read) => read.status === 'fulfilled')
    .map((read) => read.value)
    .filter((value): value is GiteePRCheckSummary => value !== null)
}
