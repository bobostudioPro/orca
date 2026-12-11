import type {
  GiteeIssueWorkItem,
  GiteePullRequestWorkItem,
  GiteeWorkItemLabel,
  GiteeWorkItemState
} from '../../shared/gitee/gitee-types'
import type { PRMergeableState } from '../../shared/github/pull-requests/pull-request-types'
import { asArray, asBoolean, asInteger, asRecord, asString, asTrimmedString } from './boundary'
import type { GiteeRepoRef } from './repository-ref'

const DEFAULT_LABEL_COLOR = '#8b949e'

export type RawGiteeUserRef = {
  login?: string | null
  name?: string | null
  avatar_url?: string | null
}

export type RawGiteeBranchRef = {
  ref?: string | null
  label?: string | null
  sha?: string | null
}

export type RawGiteePullRequest = {
  number?: number | string | null
  title?: string | null
  state?: string | null
  body?: string | null
  html_url?: string | null
  created_at?: string | null
  updated_at?: string | null
  merged_at?: string | null
  draft?: boolean | null
  mergeable?: boolean | null
  user?: RawGiteeUserRef | null
  labels?: { name?: string | null; color?: string | null }[] | null
  assignees?: RawGiteeUserRef[] | null
  testers?: RawGiteeUserRef[] | null
  assignee?: RawGiteeUserRef | null
  head?: RawGiteeBranchRef | string | null
  base?: RawGiteeBranchRef | string | null
}

export type RawGiteeIssue = {
  number?: number | string | null
  title?: string | null
  state?: string | null
  body?: string | null
  html_url?: string | null
  created_at?: string | null
  updated_at?: string | null
  user?: RawGiteeUserRef | null
  labels?: { name?: string | null; color?: string | null }[] | null
  assignee?: RawGiteeUserRef | null
  collaborators?: RawGiteeUserRef[] | null
}

export function normalizeGiteeLabelColor(color: string | null | undefined): string {
  const trimmed = color?.trim().replace(/^#/, '') ?? ''
  return /^[0-9a-f]{6}$/i.test(trimmed) ? `#${trimmed.toLowerCase()}` : DEFAULT_LABEL_COLOR
}

export function mapGiteeLabels(labels: unknown): GiteeWorkItemLabel[] {
  const mapped: GiteeWorkItemLabel[] = []
  for (const label of asArray(labels)) {
    const record = asRecord(label)
    const name = asTrimmedString(record?.name)
    if (name) {
      mapped.push({ name, color: normalizeGiteeLabelColor(asString(record?.color)) })
    }
  }
  return mapped
}

function personName(value: unknown): string | null {
  const record = asRecord(value)
  return asTrimmedString(record?.login) ?? asTrimmedString(record?.name)
}

export function mapGiteePeople(people: unknown): string[] {
  const names: string[] = []
  for (const person of asArray(people)) {
    const name = personName(person)
    if (name) {
      names.push(name)
    }
  }
  return names
}

export function mapGiteePullRequestState(raw: {
  state?: unknown
  merged_at?: unknown
  draft?: unknown
}): GiteeWorkItemState {
  if (asTrimmedString(raw.merged_at)) {
    return 'merged'
  }
  const state = asTrimmedString(raw.state)?.toLowerCase()
  if (state === 'merged') {
    return 'merged'
  }
  if (state === 'closed') {
    return 'closed'
  }
  if (asBoolean(raw.draft) === true) {
    return 'draft'
  }
  return 'open'
}

/** Gitee tracks progressing and rejected beyond open/closed; both collapse to the UI's two states. */
export function mapGiteeIssueState(value: unknown): 'open' | 'closed' {
  const state = asTrimmedString(value)?.toLowerCase()
  return state === 'closed' || state === 'rejected' ? 'closed' : 'open'
}

export function mapGiteeMergeable(raw: { draft?: unknown; mergeable?: unknown }): PRMergeableState {
  if (asBoolean(raw.mergeable) === true) {
    return 'MERGEABLE'
  }
  // Gitee reports drafts as unmergeable, so false only signals a conflict on non-drafts.
  if (asBoolean(raw.mergeable) === false && asBoolean(raw.draft) !== true) {
    return 'CONFLICTING'
  }
  return 'UNKNOWN'
}

function readBranchRef(value: unknown): { ref: string | null; sha: string | null } {
  if (typeof value === 'string') {
    // Older responses flatten the head to `owner:branch`.
    const ref = value.includes(':') ? value.slice(value.indexOf(':') + 1) : value
    return { ref: asTrimmedString(ref), sha: null }
  }
  const record = asRecord(value)
  return {
    ref: asTrimmedString(record?.ref),
    sha: asTrimmedString(record?.sha)
  }
}

export function mapGiteePullRequestRow(
  raw: unknown,
  _repo?: GiteeRepoRef
): GiteePullRequestWorkItem | null {
  const record = asRecord(raw)
  if (!record) {
    return null
  }
  const number = asInteger(record.number)
  const title = asTrimmedString(record.title)
  const url = asTrimmedString(record.html_url)
  if (number === null || !title || !url) {
    return null
  }
  const user = asRecord(record.user)
  const reviewers = mapGiteePeople(record.assignees)
  const head = readBranchRef(record.head)
  return {
    type: 'pr',
    number,
    title,
    state: mapGiteePullRequestState(record),
    url,
    updatedAt: asTrimmedString(record.updated_at) ?? '',
    author: personName(user),
    authorAvatarUrl: asTrimmedString(user?.avatar_url),
    labels: mapGiteeLabels(record.labels),
    mergeable: mapGiteeMergeable(record),
    ...(reviewers.length > 0 ? { reviewers } : {}),
    ...(head.sha ? { headSha: head.sha } : {}),
    ...(head.ref ? { headRef: head.ref } : {})
  }
}

/** Gitee issue numbers are alphanumeric codes, not repo-wide integers. */
export function mapGiteeIssueRow(raw: unknown): GiteeIssueWorkItem | null {
  const record = asRecord(raw)
  if (!record) {
    return null
  }
  const number = asTrimmedString(record.number) ?? asInteger(record.number)?.toString()
  const title = asTrimmedString(record.title)
  const url = asTrimmedString(record.html_url)
  if (!number || !title || !url) {
    return null
  }
  const user = asRecord(record.user)
  return {
    type: 'issue',
    number,
    title,
    state: mapGiteeIssueState(record.state),
    url,
    updatedAt: asTrimmedString(record.updated_at) ?? '',
    author: personName(user),
    authorAvatarUrl: asTrimmedString(user?.avatar_url),
    labels: mapGiteeLabels(record.labels)
  }
}
