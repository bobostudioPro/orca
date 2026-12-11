import type { PRCheckAnnotation, PRCheckDetail } from '../../../github/checks/check-types'
import type { ProviderCheckSummary } from '../../../github/pull-requests/pull-request-types'
import { summarizeProviderChecks } from '../provider-check-summary'

export type GiteeCheckRunOutput = {
  title?: string | null
  summary?: string | null
  text?: string | null
  annotations?: GiteeCheckAnnotationLike[] | null
}

export type GiteeCheckAnnotationLike = {
  path?: string | null
  start_line?: number | null
  end_line?: number | null
  start_column?: number | null
  end_column?: number | null
  annotation_level?: string | null
  title?: string | null
  message?: string | null
  raw_details?: string | null
  blob_href?: string | null
  startLine?: number | null
  endLine?: number | null
  startColumn?: number | null
  endColumn?: number | null
  annotationLevel?: string | null
  rawDetails?: string | null
  blobHref?: string | null
}

export type GiteeCheckRunLike = {
  id?: number | string | null
  name?: string | null
  status?: string | null
  conclusion?: string | null
  head_sha?: string | null
  headSha?: string | null
  html_url?: string | null
  htmlUrl?: string | null
  url?: string | null
  details_url?: string | null
  detailsUrl?: string | null
  started_at?: string | null
  startedAt?: string | null
  completed_at?: string | null
  completedAt?: string | null
  output?: GiteeCheckRunOutput | null
  annotations?: GiteeCheckAnnotationLike[] | null
}

const DEFAULT_CHECK_NAME = 'Check'

const CONCLUSION_BY_GITEE: Record<string, PRCheckDetail['conclusion']> = {
  success: 'success',
  failure: 'failure',
  error: 'failure',
  timed_out: 'timed_out',
  cancelled: 'cancelled',
  neutral: 'neutral',
  skipped: 'skipped',
  action_required: 'action_required',
  pending: 'pending',
  stale: 'failure'
}

function nonEmpty(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function safeHttpUrl(value: string | null | undefined, webBaseUrl: string): string | null {
  const trimmed = value?.trim()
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

function parseCheckRunId(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
    return value
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const parsed = Number(value)
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined
  }
  return undefined
}

function normalizeStatus(value: string | null | undefined): PRCheckDetail['status'] {
  switch (value?.trim().toLowerCase()) {
    case 'queued':
      return 'queued'
    case 'in_progress':
    case 'running':
      return 'in_progress'
    case 'completed':
      return 'completed'
    default:
      return 'queued'
  }
}

export function giteeCheckRunToPRCheck(
  run: GiteeCheckRunLike,
  webBaseUrl: string
): PRCheckDetail | null {
  const name = nonEmpty(run.name) ?? nonEmpty(run.output?.title) ?? DEFAULT_CHECK_NAME
  const status = normalizeStatus(run.status)
  const conclusion = run.conclusion
    ? (CONCLUSION_BY_GITEE[run.conclusion.trim().toLowerCase()] ?? 'neutral')
    : status === 'completed'
      ? null
      : 'pending'
  const output = run.output ?? null
  const description = nonEmpty(output?.summary) ?? nonEmpty(output?.title)
  const startedAt = nonEmpty(run.started_at) ?? nonEmpty(run.startedAt)
  const completedAt = nonEmpty(run.completed_at) ?? nonEmpty(run.completedAt)
  const checkRunId = parseCheckRunId(run.id)
  return {
    name,
    status,
    conclusion,
    url:
      safeHttpUrl(run.html_url ?? run.htmlUrl, webBaseUrl) ??
      safeHttpUrl(run.details_url ?? run.detailsUrl, webBaseUrl),
    ...(description ? { description } : {}),
    ...(startedAt ? { startedAt } : {}),
    ...(completedAt ? { completedAt } : {}),
    ...(checkRunId ? { checkRunId } : {})
  }
}

export function giteeCheckRunsToPRChecks(
  runs: readonly GiteeCheckRunLike[],
  webBaseUrl: string
): PRCheckDetail[] {
  const checks: PRCheckDetail[] = []
  for (const run of runs) {
    const check = giteeCheckRunToPRCheck(run, webBaseUrl)
    if (check) {
      checks.push(check)
    }
  }
  return checks
}

export function summarizeGiteeChecks(
  checks: readonly Pick<PRCheckDetail, 'status' | 'conclusion'>[]
): ProviderCheckSummary {
  return summarizeProviderChecks(checks)
}

export function giteeAnnotationsToPRCheckAnnotations(
  annotations: readonly GiteeCheckAnnotationLike[]
): PRCheckAnnotation[] {
  const mapped: PRCheckAnnotation[] = []
  for (const annotation of annotations) {
    const message = nonEmpty(annotation.message)
    if (!message) {
      continue
    }
    mapped.push({
      path: nonEmpty(annotation.path),
      startLine: annotation.start_line ?? annotation.startLine ?? null,
      endLine: annotation.end_line ?? annotation.endLine ?? null,
      annotationLevel: nonEmpty(annotation.annotation_level ?? annotation.annotationLevel),
      title: nonEmpty(annotation.title),
      message,
      rawDetails: nonEmpty(annotation.raw_details ?? annotation.rawDetails)
    })
  }
  return mapped
}
