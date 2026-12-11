import type { ProviderCheckSummary } from '../../shared/github/pull-requests/pull-request-types'
import type { GiteeWorkItemState } from '../../shared/gitee/gitee-types'
import { GITEE_WEB_BASE_URL } from '../../shared/gitee/gitee-credentials'
import {
  getHostedReviewLocalGitOptions,
  type HostedReviewExecutionOptions
} from '../source-control/hosted-review-git-options'
import { getGiteeAuthConfig } from './auth-config'
import {
  getStoredGiteeMetadata,
  hasStoredGiteeCredential,
  loadStoredGiteeSecret
} from './credential-store'
import { getGiteeCommitChecks } from './checks'
import { requestGitee } from './api-request'
import { encodedGiteeRepoPath, getGiteeRepoRef, type GiteeRepoRef } from './repository-ref'
import { fetchGiteeUserResult } from './user-request'
import { mapGiteePullRequestRow, type RawGiteePullRequest } from './task-list-mappers'

const PULL_REQUEST_PAGE_LIMIT = 50
const MAX_PULL_REQUEST_PAGES = 5
const PULL_REQUEST_LIST_TIMEOUT_MS = 15_000

export type GiteeAuthStatus = {
  configured: boolean
  authenticated: boolean
  account: string | null
  baseUrl: string
  baseUrlFromEnv?: boolean
  tokenConfigured: boolean
}

export type GiteePullRequestInfo = {
  number: number
  title: string
  state: GiteeWorkItemState
  url: string
  updatedAt: string
  mergeable: NonNullable<ReturnType<typeof mapGiteePullRequestRow>>['mergeable']
  headSha?: string
  checksSummary?: ProviderCheckSummary
  status: Awaited<ReturnType<typeof getGiteeCommitChecks>>['status']
}

function branchLeaf(value: string): string {
  return value
    .replace(/^refs\/heads\//, '')
    .replace(/^[^/]+\//, '')
    .trim()
}

async function normalizePullRequest(
  repo: GiteeRepoRef,
  raw: RawGiteePullRequest
): Promise<GiteePullRequestInfo | null> {
  const item = mapGiteePullRequestRow(raw, repo)
  if (!item) {
    return null
  }
  const commitChecks = await getGiteeCommitChecks(repo, item.headSha)
  return {
    number: item.number,
    title: item.title,
    state: item.state,
    url: item.url,
    updatedAt: item.updatedAt,
    mergeable: item.mergeable ?? 'UNKNOWN',
    ...(item.headSha ? { headSha: item.headSha } : {}),
    checksSummary: commitChecks.checksSummary,
    status: commitChecks.status
  }
}

export async function getGiteeAuthStatus(): Promise<GiteeAuthStatus> {
  const config = getGiteeAuthConfig()
  const stored = await hasStoredGiteeCredential()
  const metadata = stored ? await getStoredGiteeMetadata() : null
  // Memory only: status must not trigger a keychain prompt on every preflight.
  const storedSecret = stored ? await loadStoredGiteeSecret() : null
  const token = config.token ?? storedSecret?.token ?? null
  const tokenConfigured = token !== null || stored
  if (!token) {
    return {
      configured: false,
      authenticated: false,
      account: metadata?.account ?? null,
      baseUrl: GITEE_WEB_BASE_URL,
      baseUrlFromEnv: false,
      tokenConfigured
    }
  }
  const user = await fetchGiteeUserResult({ token, timeoutMs: 4000 })
  return {
    configured: true,
    authenticated: user.ok,
    account: user.ok ? (user.user.login ?? user.user.name ?? metadata?.account ?? null) : null,
    baseUrl: GITEE_WEB_BASE_URL,
    baseUrlFromEnv: false,
    tokenConfigured
  }
}

export async function getGiteePullRequest(
  repoPath: string,
  prNumber: number,
  connectionId?: string | null,
  options: HostedReviewExecutionOptions = {}
): Promise<GiteePullRequestInfo | null> {
  const repo = await getGiteeRepoRef(
    repoPath,
    connectionId,
    getHostedReviewLocalGitOptions(options)
  )
  if (!repo) {
    return null
  }
  const raw = await requestGitee<RawGiteePullRequest>(
    `/repos/${encodedGiteeRepoPath(repo)}/pulls/${encodeURIComponent(String(prNumber))}`,
    { allowNotFound: true }
  )
  return raw ? normalizePullRequest(repo, raw) : null
}

async function listPullRequestPages(
  repo: GiteeRepoRef,
  branchName: string,
  throwOnFailure: boolean
): Promise<RawGiteePullRequest[] | null> {
  const path = `/repos/${encodedGiteeRepoPath(repo)}/pulls`
  const found: RawGiteePullRequest[] = []
  for (let page = 1; page <= MAX_PULL_REQUEST_PAGES; page += 1) {
    let rows: RawGiteePullRequest[] | null
    try {
      rows = await requestGitee<RawGiteePullRequest[]>(
        path,
        {
          searchParams: {
            state: 'all',
            sort: 'updated',
            direction: 'desc',
            page,
            per_page: PULL_REQUEST_PAGE_LIMIT
          },
          timeoutMs: PULL_REQUEST_LIST_TIMEOUT_MS
        },
        true
      )
    } catch (error) {
      if (throwOnFailure) {
        throw error
      }
      return found.length > 0 ? found : null
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      break
    }
    found.push(...rows)
    const matched = rows.some((row) => {
      const head = typeof row.head === 'object' ? row.head?.ref : row.head
      return typeof head === 'string' && branchLeaf(head) === branchName
    })
    if (matched || rows.length < PULL_REQUEST_PAGE_LIMIT) {
      break
    }
  }
  return found
}

export async function getGiteePullRequestForBranch(
  repoPath: string,
  branch: string,
  linkedPRNumber?: number | null,
  connectionId?: string | null,
  options: HostedReviewExecutionOptions = {},
  throwOnFailure = false
): Promise<GiteePullRequestInfo | null> {
  const branchName = branch.replace(/^refs\/heads\//, '').trim()
  if (!branchName && linkedPRNumber == null) {
    return null
  }
  const repo = await getGiteeRepoRef(
    repoPath,
    connectionId,
    getHostedReviewLocalGitOptions(options)
  )
  if (!repo) {
    if (throwOnFailure) {
      throw new Error('Gitee repository could not be resolved')
    }
    return null
  }
  if (branchName) {
    const rows = await listPullRequestPages(repo, branchName, throwOnFailure)
    const match = rows?.find((row) => {
      const head = typeof row.head === 'object' ? row.head?.ref : row.head
      return typeof head === 'string' && branchLeaf(head) === branchName
    })
    if (match) {
      return normalizePullRequest(repo, match)
    }
  }
  if (typeof linkedPRNumber === 'number') {
    const linked = await getGiteePullRequest(repoPath, linkedPRNumber, connectionId, options)
    if (linked) {
      return linked
    }
  }
  return null
}

/** Surface lookup failures as unavailable rather than a false missing review. */
export function getGiteePullRequestForBranchOrThrow(
  repoPath: string,
  branch: string,
  linkedPRNumber?: number | null,
  connectionId?: string | null,
  options: HostedReviewExecutionOptions = {}
): Promise<GiteePullRequestInfo | null> {
  return getGiteePullRequestForBranch(repoPath, branch, linkedPRNumber, connectionId, options, true)
}

export async function getGiteeRepoSlug(
  repoPath: string,
  connectionId?: string | null,
  options: HostedReviewExecutionOptions = {}
): Promise<GiteeRepoRef | null> {
  return getGiteeRepoRef(repoPath, connectionId, getHostedReviewLocalGitOptions(options))
}

export function invalidateGiteePullRequestScanForRepo(_repo: GiteeRepoRef): void {
  // Gitee branch lookups are not cached, so a create/update needs no invalidation.
}
