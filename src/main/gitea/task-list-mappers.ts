import type { GiteaWorkItem, GiteaWorkItemLabel } from '../../shared/gitea/gitea-types'
import {
  mapGiteaMergeable,
  mapGiteaPullRequestState,
  type RawGiteaPullRequest
} from './pull-request-mappers'

export type RawGiteaIssue = {
  number?: number
  title?: string
  state?: string | null
  body?: string | null
  html_url?: string | null
  created_at?: string | null
  updated_at?: string | null
  user?: { login?: string | null; full_name?: string | null; avatar_url?: string | null } | null
  labels?: { name?: string | null; color?: string | null }[] | null
  assignees?: { login?: string | null; full_name?: string | null }[] | null
  pull_request?: unknown
}

function normalizeLabelColor(color: string | null | undefined): string {
  const trimmed = color?.trim().replace(/^#/, '') ?? ''
  return /^[0-9a-f]{6}$/i.test(trimmed) ? `#${trimmed.toLowerCase()}` : '#8b949e'
}

export function mapLabels(
  labels: { name?: string | null; color?: string | null }[] | null | undefined
): GiteaWorkItemLabel[] {
  return (labels ?? [])
    .filter((label): label is { name: string; color?: string | null } =>
      Boolean(label.name?.trim())
    )
    .map((label) => ({ name: label.name.trim(), color: normalizeLabelColor(label.color) }))
}

export function mapGiteaPullRequestRow(raw: RawGiteaPullRequest): GiteaWorkItem | null {
  if (typeof raw.number !== 'number' || !raw.title || !raw.html_url) {
    return null
  }
  const headSha = raw.head?.sha?.trim()
  const headRef = raw.head?.ref?.trim()
  const reviewers = (raw.requested_reviewers ?? [])
    .map((reviewer) => reviewer.login ?? reviewer.full_name ?? '')
    .filter(Boolean)
  return {
    type: 'pr',
    number: raw.number,
    title: raw.title,
    state: mapGiteaPullRequestState(raw),
    url: raw.html_url,
    updatedAt: raw.updated_at ?? '',
    author: raw.user?.login ?? raw.user?.full_name ?? null,
    authorAvatarUrl: raw.user?.avatar_url ?? null,
    labels: mapLabels(raw.labels),
    mergeable: mapGiteaMergeable(raw),
    ...(reviewers.length > 0 ? { reviewers } : {}),
    ...(headSha ? { headSha } : {}),
    ...(headRef ? { headRef } : {})
  }
}

/** Older servers can return pull requests from the issues endpoint; the caller wants issues only. */
export function mapGiteaIssueRow(raw: RawGiteaIssue): GiteaWorkItem | null {
  if (raw.pull_request) {
    return null
  }
  if (typeof raw.number !== 'number' || !raw.title || !raw.html_url) {
    return null
  }
  return {
    type: 'issue',
    number: raw.number,
    title: raw.title,
    state: raw.state?.trim().toLowerCase() === 'closed' ? 'closed' : 'open',
    url: raw.html_url,
    updatedAt: raw.updated_at ?? '',
    author: raw.user?.login ?? raw.user?.full_name ?? null,
    authorAvatarUrl: raw.user?.avatar_url ?? null,
    labels: mapLabels(raw.labels)
  }
}
