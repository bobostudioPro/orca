import type { PRCheckDetail } from '../../../github/checks/check-types'
import type { ProviderCheckSummary } from '../../../github/pull-requests/pull-request-types'
import { summarizeProviderChecks } from '../provider-check-summary'

export type GiteaCommitStatusLike = {
  status?: string | null
  state?: string | null
  context?: string | null
  description?: string | null
  target_url?: string | null
  created_at?: string | null
  updated_at?: string | null
}

const DEFAULT_CHECK_NAME = 'Status'

function giteaStatusVerdict(status: GiteaCommitStatusLike): string {
  return (status.status ?? status.state ?? '').trim().toLowerCase()
}

function resolveTargetUrl(targetUrl: string | null | undefined, webBaseUrl: string): string | null {
  const trimmed = targetUrl?.trim()
  if (!trimmed) {
    return null
  }
  try {
    const url = new URL(trimmed, webBaseUrl)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

export function giteaCommitStatusToPRCheck(
  status: GiteaCommitStatusLike,
  webBaseUrl: string
): PRCheckDetail | null {
  const verdict = giteaStatusVerdict(status)
  if (!verdict) {
    return null
  }
  const pending = verdict === 'pending'
  const conclusion: PRCheckDetail['conclusion'] =
    verdict === 'success'
      ? 'success'
      : verdict === 'skipped'
        ? 'skipped'
        : verdict === 'pending'
          ? 'pending'
          : verdict === 'failure' || verdict === 'error' || verdict === 'warning'
            ? 'failure'
            : 'neutral'
  const createdAt = status.created_at?.trim() || undefined
  const updatedAt = status.updated_at?.trim() || createdAt
  const description = status.description?.trim()
  return {
    name: status.context?.trim() || DEFAULT_CHECK_NAME,
    status: pending ? 'in_progress' : 'completed',
    conclusion,
    url: resolveTargetUrl(status.target_url, webBaseUrl),
    ...(description ? { description } : {}),
    ...(createdAt ? { startedAt: createdAt } : {}),
    ...(!pending && updatedAt ? { completedAt: updatedAt } : {})
  }
}

/** Gitea may report several rows per context; the newest row is the current verdict. */
export function giteaCommitStatusesToPRChecks(
  statuses: readonly GiteaCommitStatusLike[],
  webBaseUrl: string
): PRCheckDetail[] {
  const byContext = new Map<string, { check: PRCheckDetail; updatedAt: number }>()
  const checks: PRCheckDetail[] = []
  for (const status of statuses) {
    const check = giteaCommitStatusToPRCheck(status, webBaseUrl)
    if (!check) {
      continue
    }
    const context = status.context?.trim().toLowerCase()
    if (!context) {
      checks.push(check)
      continue
    }
    const updatedAt = Date.parse(status.updated_at ?? status.created_at ?? '') || 0
    const previous = byContext.get(context)
    if (!previous || updatedAt >= previous.updatedAt) {
      byContext.set(context, { check, updatedAt })
    }
  }
  return [...checks, ...[...byContext.values()].map((entry) => entry.check)]
}

export function summarizeGiteaChecks(checks: readonly PRCheckDetail[]): ProviderCheckSummary {
  return summarizeProviderChecks(checks)
}
