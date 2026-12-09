import type {
  GiteaPRCheckSummary,
  GiteaTaskListError,
  GiteaTaskListResult,
  GiteaTaskState
} from '../../shared/gitea/gitea-types'
import { mapSettledWithConcurrency } from '../../shared/concurrency/map-with-concurrency'
import { cancelUnreadResponseBody } from '../lib/unread-response-body'
import {
  getHostedReviewLocalGitOptions,
  type HostedReviewExecutionOptions
} from '../source-control/hosted-review-git-options'
import { giteaApiBaseUrlForRepo, giteaAuthHeadersForBaseUrl } from './auth-config'
import { getGiteaCommitChecks } from './commit-checks'
import { mapGiteaIssueRow, mapGiteaPullRequestRow, type RawGiteaIssue } from './task-list-mappers'
import type { RawGiteaPullRequest } from './pull-request-mappers'
import { encodedGiteaRepoPath } from './repo-path'
import { getGiteaRepoRef, type GiteaRepoRef } from './repository-ref'
import { resolveGiteaAuthConfig } from './resolve-auth'

const TASK_LIST_TIMEOUT_MS = 15_000
const CHECK_CONCURRENCY = 4
const MAX_CHECK_ITEMS = 50

type TaskListArgs = {
  repoPath: string
  state?: GiteaTaskState
  page?: number
  limit?: number
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}

type ListPage<T> = { data: T | null; error?: GiteaTaskListError }

function listError(status: number, message: string): GiteaTaskListError {
  if (status === 401) {
    return { type: 'auth_required', message: 'Gitea / Forgejo authentication is required.' }
  }
  if (status === 403) {
    return {
      type: 'forbidden',
      message: 'The Gitea / Forgejo token lacks access to this repository.'
    }
  }
  if (status === 404) {
    return { type: 'not_found', message: 'The Gitea / Forgejo repository was not found.' }
  }
  if (status === 0) {
    return { type: 'unreachable', message: message || 'Could not reach Gitea / Forgejo.' }
  }
  return { type: 'unknown', message: message || `Gitea / Forgejo request failed (HTTP ${status}).` }
}

async function requestListPage<T>(
  baseUrl: string,
  path: string,
  searchParams: Record<string, string | number>
): Promise<ListPage<T>> {
  const config = await resolveGiteaAuthConfig()
  const url = new URL(`${baseUrl.replace(/\/+$/, '')}${path}`)
  for (const [key, value] of Object.entries(searchParams)) {
    url.searchParams.set(key, String(value))
  }
  let response: Response
  try {
    response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        ...giteaAuthHeadersForBaseUrl(baseUrl, config)
      },
      signal: AbortSignal.timeout(TASK_LIST_TIMEOUT_MS)
    })
  } catch (error) {
    return {
      data: null,
      error: listError(0, error instanceof Error ? error.message : String(error))
    }
  }
  if (!response.ok) {
    let message = ''
    try {
      const body: unknown = await response.json()
      if (body && typeof body === 'object' && 'message' in body) {
        message = typeof body.message === 'string' ? body.message : ''
      }
    } catch {
      // The status alone classifies the failure.
    }
    if (!message) {
      await cancelUnreadResponseBody(response)
    }
    return { data: null, error: listError(response.status, message) }
  }
  try {
    const data: T = await response.json()
    return { data }
  } catch {
    return {
      data: null,
      error: listError(response.status, 'Gitea / Forgejo returned invalid JSON.')
    }
  }
}

async function resolveRepo(
  args: TaskListArgs
): Promise<{ repo: GiteaRepoRef; baseUrl: string; repoPath: string } | null> {
  const repo = await getGiteaRepoRef(
    args.repoPath,
    args.connectionId,
    getHostedReviewLocalGitOptions(args.options ?? {})
  )
  return repo
    ? { repo, baseUrl: giteaApiBaseUrlForRepo(repo), repoPath: encodedGiteaRepoPath(repo) }
    : null
}

export async function listGiteaPullRequests(args: TaskListArgs): Promise<GiteaTaskListResult> {
  const page = args.page ?? 1
  const limit = args.limit ?? 50
  const resolved = await resolveRepo(args)
  if (!resolved) {
    return { items: [], page, limit, hasMore: false }
  }
  const result = await requestListPage<RawGiteaPullRequest[]>(
    resolved.baseUrl,
    `/repos/${resolved.repoPath}/pulls`,
    { state: args.state ?? 'open', sort: 'recentupdate', page, limit }
  )
  if (result.error) {
    return { items: [], page, limit, hasMore: false, error: result.error }
  }
  const items = (result.data ?? [])
    .map(mapGiteaPullRequestRow)
    .filter((item): item is NonNullable<typeof item> => item !== null)
  return { items, page, limit, hasMore: items.length === limit }
}

export async function listGiteaIssues(args: TaskListArgs): Promise<GiteaTaskListResult> {
  const page = args.page ?? 1
  const limit = args.limit ?? 50
  const resolved = await resolveRepo(args)
  if (!resolved) {
    return { items: [], page, limit, hasMore: false }
  }
  const result = await requestListPage<RawGiteaIssue[]>(
    resolved.baseUrl,
    `/repos/${resolved.repoPath}/issues`,
    { state: args.state ?? 'open', type: 'issues', sort: 'recentupdate', page, limit }
  )
  if (result.error) {
    return { items: [], page, limit, hasMore: false, error: result.error }
  }
  const items = (result.data ?? [])
    .map(mapGiteaIssueRow)
    .filter((item): item is NonNullable<typeof item> => item !== null)
  return { items, page, limit, hasMore: items.length === limit }
}

/** Bounded batch hydration for the PR checks column; failures leave that row's pill neutral. */
export async function getGiteaPRCheckSummaries(args: {
  repoPath: string
  items: { number: number; headSha?: string | null }[]
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}): Promise<GiteaPRCheckSummary[]> {
  const resolved = await resolveRepo({
    repoPath: args.repoPath,
    connectionId: args.connectionId,
    options: args.options
  })
  if (!resolved) {
    return []
  }
  const reads = await mapSettledWithConcurrency(
    args.items.slice(0, MAX_CHECK_ITEMS),
    CHECK_CONCURRENCY,
    async (item): Promise<GiteaPRCheckSummary | null> => {
      const headSha = item.headSha?.trim()
      if (!headSha) {
        return null
      }
      try {
        const read = await getGiteaCommitChecks(resolved.repo, headSha)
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
    .filter((value): value is GiteaPRCheckSummary => value !== null)
}
