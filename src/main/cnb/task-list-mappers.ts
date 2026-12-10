import type { CnbWorkItem, CnbWorkItemLabel, CnbWorkItemState } from '../../shared/cnb/cnb-types'
import type { PRMergeableState } from '../../shared/github/pull-requests/pull-request-types'
import type { CnbRepoRef } from './repository-ref'
import { cnbWorkItemUrl } from './repository-ref'

export type RawCnbUser = {
  username?: string | null
  nickname?: string | null
  avatar?: string | null
}

export type RawCnbLabel = {
  name?: string | null
  color?: string | null
}

export type RawCnbRef = {
  ref?: string | null
  sha?: string | null
}

export type RawCnbPullRequest = {
  number?: string | number | null
  title?: string | null
  state?: string | null
  body?: string | null
  is_merged?: boolean | null
  is_wip?: boolean | null
  mergeable_state?: string | null
  updated_at?: string | null
  created_at?: string | null
  author?: RawCnbUser | null
  labels?: RawCnbLabel[] | null
  reviewers?: { user?: RawCnbUser | null }[] | RawCnbUser[] | null
  head?: RawCnbRef | null
  base?: RawCnbRef | null
}

export type RawCnbIssue = {
  number?: string | number | null
  title?: string | null
  state?: string | null
  body?: string | null
  updated_at?: string | null
  created_at?: string | null
  author?: RawCnbUser | null
  labels?: RawCnbLabel[] | null
}

export function parseCnbNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
    return value
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const parsed = Number(value)
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
  }
  return null
}

function normalizeLabelColor(color: string | null | undefined): string {
  const trimmed = color?.trim().replace(/^#/, '') ?? ''
  return /^[0-9a-f]{6}$/i.test(trimmed) ? `#${trimmed.toLowerCase()}` : '#8b949e'
}

function mapLabels(labels: RawCnbLabel[] | null | undefined): CnbWorkItemLabel[] {
  return (labels ?? [])
    .filter((label): label is { name: string; color?: string | null } =>
      Boolean(label.name?.trim())
    )
    .map((label) => ({ name: label.name.trim(), color: normalizeLabelColor(label.color) }))
}

function personName(user: RawCnbUser | null | undefined): string | null {
  return user?.username ?? user?.nickname ?? null
}

function mapState(raw: RawCnbPullRequest): CnbWorkItemState {
  if (raw.is_merged) {
    return 'merged'
  }
  if (raw.is_wip) {
    return 'draft'
  }
  return raw.state?.trim().toLowerCase() === 'closed' ? 'closed' : 'open'
}

function mapMergeable(raw: RawCnbPullRequest): PRMergeableState {
  const state = raw.mergeable_state?.trim().toLowerCase()
  if (state === 'clean' || state === 'mergeable' || state === 'true') {
    return 'MERGEABLE'
  }
  if (
    state === 'conflict' ||
    state === 'conflicted' ||
    state === 'no-merge-base' ||
    state === 'dirty' ||
    state === 'false'
  ) {
    return 'CONFLICTING'
  }
  return 'UNKNOWN'
}

function reviewerNames(raw: RawCnbPullRequest): string[] {
  return (raw.reviewers ?? [])
    .map((entry) => personName('user' in entry ? entry.user : entry) ?? '')
    .filter(Boolean)
}

export function mapCnbPullRequestRow(raw: RawCnbPullRequest, repo: CnbRepoRef): CnbWorkItem | null {
  const number = parseCnbNumber(raw.number)
  if (number === null || !raw.title) {
    return null
  }
  const headSha = raw.head?.sha?.trim()
  const headRef = raw.head?.ref?.trim()
  const reviewers = reviewerNames(raw)
  return {
    type: 'pr',
    number,
    title: raw.title,
    state: mapState(raw),
    url: cnbWorkItemUrl(repo, 'pr', number),
    updatedAt: raw.updated_at ?? '',
    author: personName(raw.author),
    authorAvatarUrl: raw.author?.avatar ?? null,
    labels: mapLabels(raw.labels),
    mergeable: mapMergeable(raw),
    ...(reviewers.length > 0 ? { reviewers } : {}),
    ...(headSha ? { headSha } : {}),
    ...(headRef ? { headRef } : {})
  }
}

export function mapCnbIssueRow(raw: RawCnbIssue, repo: CnbRepoRef): CnbWorkItem | null {
  const number = parseCnbNumber(raw.number)
  if (number === null || !raw.title) {
    return null
  }
  return {
    type: 'issue',
    number,
    title: raw.title,
    state: raw.state?.trim().toLowerCase() === 'closed' ? 'closed' : 'open',
    url: cnbWorkItemUrl(repo, 'issue', number),
    updatedAt: raw.updated_at ?? '',
    author: personName(raw.author),
    authorAvatarUrl: raw.author?.avatar ?? null,
    labels: mapLabels(raw.labels)
  }
}
