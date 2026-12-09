import type { GiteaRepoRef } from './repository-ref'
import { giteaApiBaseUrlForRepo } from './auth-config'
import { requestJsonAtBase } from './api-request'
import {
  deriveGiteaCommitStatus,
  type RawGiteaCombinedStatus,
  type RawGiteaCommitStatus
} from './pull-request-mappers'
import {
  giteaCommitStatusesToPRChecks,
  summarizeGiteaChecks
} from '../../shared/source-control/checks/gitea/gitea-commit-status-checks'
import type { PRCheckDetail } from '../../shared/github/checks/check-types'
import type { ProviderCheckSummary } from '../../shared/github/pull-requests/pull-request-types'
import { encodedGiteaRepoPath } from './repo-path'

export type GiteaCommitChecks = {
  status: ReturnType<typeof deriveGiteaCommitStatus>
  checks: PRCheckDetail[] | null
  checksSummary?: ProviderCheckSummary
}

export async function getGiteaCommitChecks(
  repo: GiteaRepoRef,
  headSha: string | undefined
): Promise<GiteaCommitChecks> {
  if (!headSha) {
    return { status: 'neutral', checks: [] }
  }
  const baseUrl = giteaApiBaseUrlForRepo(repo)
  const commitsPath = `/repos/${encodedGiteaRepoPath(repo)}/commits/${encodeURIComponent(headSha)}`
  let data = await requestJsonAtBase<RawGiteaCombinedStatus>(baseUrl, `${commitsPath}/status`)
  if (!data) {
    return { status: 'neutral', checks: null }
  }
  let statuses = data.statuses
  if (!Array.isArray(statuses)) {
    // Older hosts answer the combined status without the rows; the list route still has them.
    const listed = await requestJsonAtBase<RawGiteaCommitStatus[]>(
      baseUrl,
      `${commitsPath}/statuses`,
      { searchParams: { limit: 50 } }
    )
    if (!Array.isArray(listed)) {
      return { status: deriveGiteaCommitStatus(data), checks: null }
    }
    statuses = listed
    data = { ...data, statuses }
  }
  const checks = giteaCommitStatusesToPRChecks(statuses, repo.webBaseUrl)
  return {
    status: deriveGiteaCommitStatus(data),
    checks,
    checksSummary: summarizeGiteaChecks(checks)
  }
}
