import type { PRCheckDetail, PRCheckRunDetails } from '../../shared/github/checks/check-types'
import type {
  CheckStatus,
  ProviderCheckSummary
} from '../../shared/github/pull-requests/pull-request-types'
import {
  giteeAnnotationsToPRCheckAnnotations,
  giteeCheckRunsToPRChecks,
  summarizeGiteeChecks,
  type GiteeCheckAnnotationLike,
  type GiteeCheckRunLike
} from '../../shared/source-control/checks/gitee/gitee-check-runs'
import { GiteeRequestError, requestGitee } from './api-request'
import { encodedGiteeRepoPath, type GiteeRepoRef } from './repository-ref'

type GiteeCheckRunList = GiteeCheckRunLike[] | { check_runs?: GiteeCheckRunLike[] | null }

export type GiteeCommitChecks = {
  status: CheckStatus
  checks: PRCheckDetail[]
  checksSummary: ProviderCheckSummary
}

function checkRunsFromResponse(data: GiteeCheckRunList | null): GiteeCheckRunLike[] {
  if (Array.isArray(data)) {
    return data
  }
  return Array.isArray(data?.check_runs) ? data.check_runs : []
}

export function giteeSummaryStatus(summary: ProviderCheckSummary): CheckStatus {
  switch (summary.state) {
    case 'success':
      return 'success'
    case 'failure':
      return 'failure'
    case 'pending':
      return 'pending'
    case 'neutral':
      return 'neutral'
    case 'none':
      return 'neutral'
  }
}

export async function getGiteeCommitChecks(
  repo: GiteeRepoRef,
  headSha: string | undefined
): Promise<GiteeCommitChecks> {
  if (!headSha?.trim()) {
    const checksSummary = summarizeGiteeChecks([])
    return { status: giteeSummaryStatus(checksSummary), checks: [], checksSummary }
  }
  const path = `/repos/${encodedGiteeRepoPath(repo)}/commits/${encodeURIComponent(headSha.trim())}/check-runs`
  let data: GiteeCheckRunList | null = null
  try {
    data = await requestGitee<GiteeCheckRunList>(
      path,
      { searchParams: { per_page: 100, filter: 'latest' }, allowNotFound: true },
      true
    )
  } catch (error) {
    // A missing endpoint or commit is an empty check set, not a failed review read.
    if (!(error instanceof GiteeRequestError) || error.status !== 404) {
      data = null
    }
  }
  const checks = giteeCheckRunsToPRChecks(checkRunsFromResponse(data), repo.webBaseUrl)
  const checksSummary = summarizeGiteeChecks(checks)
  return { status: giteeSummaryStatus(checksSummary), checks, checksSummary }
}

export async function getGiteeCheckRunDetails(
  repo: GiteeRepoRef,
  check: PRCheckDetail
): Promise<PRCheckRunDetails | null> {
  if (!check.checkRunId) {
    return null
  }
  const basePath = `/repos/${encodedGiteeRepoPath(repo)}/check-runs/${check.checkRunId}`
  try {
    const [run, annotations] = await Promise.all([
      requestGitee<GiteeCheckRunLike>(basePath, {}, true),
      requestGitee<GiteeCheckAnnotationLike[]>(
        `${basePath}/annotations`,
        { searchParams: { per_page: 100 } },
        true
      ).catch(() => [])
    ])
    if (!run) {
      return null
    }
    const output = run.output ?? null
    return {
      name: run.name?.trim() || check.name,
      status: run.status ?? null,
      conclusion: run.conclusion ?? null,
      url: run.html_url ?? run.htmlUrl ?? check.url,
      detailsUrl: run.details_url ?? run.detailsUrl ?? check.url,
      startedAt: run.started_at ?? run.startedAt ?? null,
      completedAt: run.completed_at ?? run.completedAt ?? null,
      title: output?.title ?? check.description ?? null,
      summary: output?.summary ?? check.description ?? null,
      text: output?.text ?? null,
      annotations: giteeAnnotationsToPRCheckAnnotations(
        Array.isArray(annotations) ? annotations : []
      ),
      jobs: []
    }
  } catch {
    return null
  }
}
