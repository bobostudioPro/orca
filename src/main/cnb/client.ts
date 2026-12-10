import type { HostedReviewExecutionOptions } from '../source-control/hosted-review-git-options'
import { getHostedReviewLocalGitOptions } from '../source-control/hosted-review-git-options'
import { getCnbAuthConfig } from './auth-config'
import {
  getStoredCnbMetadata,
  hasStoredCnbCredential,
  loadStoredCnbSecret
} from './credential-store'
import { getCnbRepoRef } from './repository-ref'
import { cnbAccountNameFromUser, fetchCnbUserResult } from './user-request'

export type CnbAuthStatus = {
  configured: boolean
  authenticated: boolean
  account: string | null
  baseUrl: string | null
  baseUrlFromEnv?: boolean
  tokenConfigured: boolean
}

export type CnbPullRequestInfo = {
  number: number
  title: string
  state: 'open' | 'closed' | 'merged' | 'draft'
  url: string
  status: 'success' | 'pending' | 'failure' | 'neutral'
  updatedAt: string
  mergeable: 'MERGEABLE' | 'CONFLICTING' | 'UNKNOWN'
  headSha?: string
}

export async function getCnbAuthStatus(): Promise<CnbAuthStatus> {
  const config = getCnbAuthConfig()
  const stored = await hasStoredCnbCredential()
  const metadata = stored ? await getStoredCnbMetadata() : null
  const storedSecret = stored ? await loadStoredCnbSecret() : null
  const token = config.token ?? storedSecret?.token ?? null
  const baseUrlFromEnv = config.apiBaseUrlFromEnv === true
  const tokenConfigured = token !== null || stored
  const baseUrl = config.apiBaseUrl ?? metadata?.baseUrl ?? null
  if (!baseUrl) {
    return {
      configured: false,
      authenticated: false,
      account: null,
      baseUrl: null,
      baseUrlFromEnv,
      tokenConfigured
    }
  }
  if (!token) {
    return {
      configured: true,
      authenticated: false,
      account: null,
      baseUrl,
      baseUrlFromEnv,
      tokenConfigured
    }
  }
  const user = await fetchCnbUserResult({ apiBaseUrl: baseUrl, token }, 4000)
  return {
    configured: true,
    authenticated: user.ok,
    account: user.ok ? cnbAccountNameFromUser(user.user) : null,
    baseUrl,
    baseUrlFromEnv,
    tokenConfigured
  }
}

export async function getCnbRepoSlug(
  repoPath: string,
  connectionId?: string | null,
  options: HostedReviewExecutionOptions = {}
) {
  return getCnbRepoRef(repoPath, connectionId, getHostedReviewLocalGitOptions(options))
}

export async function isCnbReviewCreationAuthenticated(): Promise<boolean> {
  const status = await getCnbAuthStatus()
  return status.configured && (status.authenticated || status.tokenConfigured)
}

export async function getCnbPullRequestForBranch(
  repoPath: string,
  branch: string,
  linkedPRNumber?: number | null,
  connectionId?: string | null,
  options: HostedReviewExecutionOptions = {}
) {
  const { listCnbPullRequests } = await import('./task-list')
  const listed = await listCnbPullRequests({
    repoPath,
    state: 'open',
    page: 1,
    limit: 50,
    connectionId,
    options
  })
  const wanted = branch.replace(/^refs\/heads\//, '')
  if (typeof linkedPRNumber === 'number') {
    return listed.items.find((item) => item.type === 'pr' && item.number === linkedPRNumber) ?? null
  }
  return (
    listed.items.find(
      (item) => item.type === 'pr' && item.headRef?.replace(/^refs\/heads\//, '') === wanted
    ) ?? null
  )
}
