import type {
  CnbPRCheckSummary,
  CnbTaskListError,
  CnbTaskListResult,
  CnbTaskState
} from '../../shared/cnb/cnb-types'
import { cancelUnreadResponseBody } from '../lib/unread-response-body'
import {
  getHostedReviewLocalGitOptions,
  type HostedReviewExecutionOptions
} from '../source-control/hosted-review-git-options'
import { CNB_API_ACCEPT, cnbApiBaseUrlForRepo, cnbAuthHeadersForBaseUrl } from './auth-config'
import {
  mapCnbIssueRow,
  mapCnbPullRequestRow,
  type RawCnbIssue,
  type RawCnbPullRequest
} from './task-list-mappers'
import { encodedCnbRepoPath, getCnbRepoRef } from './repository-ref'
import { resolveCnbAuthConfig } from './resolve-auth'

const TASK_LIST_TIMEOUT_MS = 15_000

type TaskListArgs = {
  repoPath: string
  state?: CnbTaskState
  page?: number
  limit?: number
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}

type ListPage<T> = { data: T | null; error?: CnbTaskListError }

function listError(status: number, message: string): CnbTaskListError {
  if (status === 401) {
    return { type: 'auth_required', message: 'CNB authentication is required.' }
  }
  if (status === 403) {
    return { type: 'forbidden', message: 'The CNB token lacks access to this repository.' }
  }
  if (status === 404) {
    return { type: 'not_found', message: 'The CNB repository was not found.' }
  }
  if (status === 0) {
    return { type: 'unreachable', message: message || 'Could not reach CNB.' }
  }
  return { type: 'unknown', message: message || `CNB request failed (HTTP ${status}).` }
}

async function requestListPage<T>(
  baseUrl: string,
  path: string,
  searchParams: Record<string, string | number>
): Promise<ListPage<T>> {
  const config = await resolveCnbAuthConfig()
  const url = new URL(`${baseUrl.replace(/\/+$/, '')}${path}`)
  for (const [key, value] of Object.entries(searchParams)) {
    url.searchParams.set(key, String(value))
  }
  let response: Response
  try {
    response = await fetch(url, {
      headers: {
        Accept: CNB_API_ACCEPT,
        ...cnbAuthHeadersForBaseUrl(baseUrl, config)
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
    await cancelUnreadResponseBody(response)
    return { data: null, error: listError(response.status, '') }
  }
  try {
    return { data: (await response.json()) as T }
  } catch {
    return { data: null, error: listError(0, 'CNB returned an invalid response') }
  }
}

async function listWorkItems(
  args: TaskListArgs,
  kind: 'prs' | 'issues'
): Promise<CnbTaskListResult> {
  const page = args.page && args.page > 0 ? args.page : 1
  const limit = args.limit && args.limit > 0 ? Math.min(args.limit, 100) : 50
  const repo = await getCnbRepoRef(
    args.repoPath,
    args.connectionId,
    args.options ? getHostedReviewLocalGitOptions(args.options) : {}
  )
  if (!repo) {
    return { items: [], page, limit, hasMore: false }
  }
  const baseUrl = cnbApiBaseUrlForRepo(repo)
  const path = `/${encodedCnbRepoPath(repo)}/-/${kind === 'prs' ? 'pulls' : 'issues'}`
  const state = args.state === 'closed' || args.state === 'all' ? args.state : 'open'
  const result = await requestListPage<RawCnbPullRequest[] | RawCnbIssue[]>(baseUrl, path, {
    page,
    page_size: limit,
    state: kind === 'issues' && state === 'all' ? 'open' : state,
    order_by: '-updated_at'
  })
  if (result.error) {
    return { items: [], page, limit, hasMore: false, error: result.error }
  }
  const rows = Array.isArray(result.data) ? result.data : []
  const items =
    kind === 'prs'
      ? rows
          .map((row) => mapCnbPullRequestRow(row as RawCnbPullRequest, repo))
          .filter((item): item is NonNullable<typeof item> => item !== null)
      : rows
          .map((row) => mapCnbIssueRow(row as RawCnbIssue, repo))
          .filter((item): item is NonNullable<typeof item> => item !== null)
  return { items, page, limit, hasMore: rows.length === limit }
}

export function listCnbPullRequests(args: TaskListArgs): Promise<CnbTaskListResult> {
  return listWorkItems(args, 'prs')
}

export function listCnbIssues(args: TaskListArgs): Promise<CnbTaskListResult> {
  return listWorkItems(args, 'issues')
}

export async function getCnbPRCheckSummaries(): Promise<CnbPRCheckSummary[]> {
  return []
}
