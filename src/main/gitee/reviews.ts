import type {
  GiteeCommentResult,
  GiteeMutationResult,
  GiteePullRequestUpdate,
  GiteeWorkItemNumber
} from '../../shared/gitee/gitee-types'
import type { HostedReviewExecutionOptions } from '../source-control/hosted-review-git-options'
import { readGiteeJson } from './api-request'
import { GiteeApiError, classifyGiteeApiError, requestGiteeMutation } from './api-mutation'
import { asPullRequestNumber, asRecord, asTrimmedString } from './boundary'
import { mapGiteeComment } from './work-item-details'
import { resolveGiteeRepo } from './resolve-repo'

export { getGiteeWorkItemDetails } from './work-item-details'
export type { GiteePullRequestUpdate }

type GiteeMutationArgs = {
  repoPath: string
  prNumber: GiteeWorkItemNumber
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}

function mutationFailure(error: unknown): GiteeMutationResult {
  return { ok: false, ...classifyGiteeApiError(error) }
}

function resolvedFailure(): { ok: false; error: string; errorCode: 'not_found' } {
  return {
    ok: false,
    error: 'Gitee repository could not be resolved',
    errorCode: 'not_found'
  }
}

function pullRequestPath(number: number): string {
  return `/pulls/${number}`
}

export async function mergeGiteePullRequest(
  args: GiteeMutationArgs & { method?: 'merge' | 'squash' | 'rebase' }
): Promise<GiteeMutationResult> {
  const number = asPullRequestNumber(args.prNumber)
  if (number === null) {
    return { ok: false, error: 'Only Gitee pull requests can be merged.', errorCode: 'validation' }
  }
  const resolved = await resolveGiteeRepo(args)
  if (!resolved) {
    return resolvedFailure()
  }
  try {
    const result = await requestGiteeMutation<unknown>(
      `/repos/${resolved.repoPath}${pullRequestPath(number)}/merge`,
      { method: 'PUT', formData: { merge_method: args.method ?? 'merge' } }
    )
    const record = asRecord(result)
    if (record?.merged === false || record?.state === false) {
      return {
        ok: false,
        error: asTrimmedString(record.message) || 'Gitee refused to merge this pull request.',
        errorCode: 'not_mergeable'
      }
    }
    return { ok: true }
  } catch (error) {
    return mutationFailure(error)
  }
}

export async function updateGiteePullRequest(
  args: GiteeMutationArgs & { updates: GiteePullRequestUpdate }
): Promise<GiteeMutationResult> {
  const number = asPullRequestNumber(args.prNumber)
  if (number === null) {
    return {
      ok: false,
      error: 'Gitee issues cannot be updated through the pull request API.',
      errorCode: 'validation'
    }
  }
  const resolved = await resolveGiteeRepo(args)
  if (!resolved) {
    return resolvedFailure()
  }
  const body: { title?: string; body?: string; state?: 'open' | 'closed'; draft?: boolean } = {}
  if (args.updates.title !== undefined) {
    const title = args.updates.title.trim()
    if (!title) {
      return {
        ok: false,
        error: 'The pull request title cannot be empty.',
        errorCode: 'validation'
      }
    }
    body.title = title
  }
  if (args.updates.body !== undefined) {
    body.body = args.updates.body
  }
  if (args.updates.state) {
    body.state = args.updates.state
  }
  if (args.updates.readyForReview) {
    const read = await readGiteeJson<unknown>(
      `/repos/${resolved.repoPath}${pullRequestPath(number)}`
    )
    if (!read.ok) {
      if (read.status === 404) {
        return {
          ok: false,
          error: 'The pull request was not found on Gitee.',
          errorCode: 'not_found'
        }
      }
      return mutationFailure(new GiteeApiError(read.status, read.message))
    }
    const pull = asRecord(read.data)
    if (!pull) {
      return {
        ok: false,
        error: 'The pull request was not found on Gitee.',
        errorCode: 'not_found'
      }
    }
    if (
      args.updates.expectedTitle !== undefined &&
      asTrimmedString(pull.title) !== args.updates.expectedTitle
    ) {
      return {
        ok: false,
        error: 'The pull request title changed while marking it ready. Refresh and try again.',
        errorCode: 'conflict'
      }
    }
    body.draft = false
  }
  if (Object.keys(body).length === 0) {
    return { ok: false, error: 'No pull request changes were provided.', errorCode: 'validation' }
  }
  try {
    await requestGiteeMutation<unknown>(`/repos/${resolved.repoPath}${pullRequestPath(number)}`, {
      method: 'PATCH',
      formData: body
    })
    return { ok: true }
  } catch (error) {
    return mutationFailure(error)
  }
}

export async function addGiteePullRequestComment(
  args: GiteeMutationArgs & { body: string; target?: 'issue' }
): Promise<GiteeCommentResult> {
  const resolved = await resolveGiteeRepo(args)
  if (!resolved) {
    return resolvedFailure()
  }
  const body = args.body.trim()
  if (!body) {
    return { ok: false, error: 'The comment cannot be empty.', errorCode: 'validation' }
  }
  const type = args.target === 'issue' ? 'issue' : 'pr'
  const kind = type === 'pr' ? 'pulls' : 'issues'
  const path = `/repos/${resolved.repoPath}/${kind}/${encodeURIComponent(String(args.prNumber))}/comments`
  try {
    const raw = await requestGiteeMutation<unknown>(path, { method: 'POST', formData: { body } })
    const comment = raw
      ? mapGiteeComment(raw, resolved.repo, { type, number: args.prNumber })
      : null
    return comment
      ? { ok: true, comment }
      : { ok: false, error: 'Gitee returned an invalid comment.', errorCode: 'unknown' }
  } catch (error) {
    return { ok: false, ...classifyGiteeApiError(error) }
  }
}
