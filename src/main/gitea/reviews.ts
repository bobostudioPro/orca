import type {
  GiteaCommentResult,
  GiteaMutationResult,
  GiteaPullRequestUpdate
} from '../../shared/gitea/gitea-types'
import { stripGiteaDraftPrefix } from '../../shared/gitea/gitea-draft'
import type { HostedReviewExecutionOptions } from '../source-control/hosted-review-git-options'
import { requestJsonAtBase } from './api-request'
import { classifyGiteaApiError, requestGiteaJson } from './api-mutation'
import { invalidateGiteaPullRequestScanForRepo } from './client'
import type { RawGiteaPullRequest } from './pull-request-mappers'
import { resolveGiteaRepo } from './resolve-repo'
import { mapGiteaComment, type RawGiteaIssueComment } from './work-item-details'

export { getGiteaWorkItemDetails } from './work-item-details'
export type { GiteaPullRequestUpdate }

type GiteaMutationArgs = {
  repoPath: string
  prNumber: number
  connectionId?: string | null
  options?: HostedReviewExecutionOptions
}

function mutationFailure(error: unknown): GiteaMutationResult {
  return { ok: false, ...classifyGiteaApiError(error) }
}

export async function mergeGiteaPullRequest(
  args: GiteaMutationArgs & { method?: 'merge' | 'squash' | 'rebase' }
): Promise<GiteaMutationResult> {
  const resolved = await resolveGiteaRepo(args)
  if (!resolved) {
    return {
      ok: false,
      error: 'Gitea / Forgejo repository could not be resolved',
      errorCode: 'not_found'
    }
  }
  const { repo, baseUrl, repoPath } = resolved
  try {
    const result = await requestGiteaJson<{ merged?: boolean; message?: string }>(
      baseUrl,
      `/repos/${repoPath}/pulls/${args.prNumber}/merge`,
      { method: 'POST', body: { Do: args.method ?? 'merge' } }
    )
    if (result?.merged === false) {
      return {
        ok: false,
        error: result.message || 'Gitea / Forgejo refused to merge this pull request.',
        errorCode: 'not_mergeable'
      }
    }
    invalidateGiteaPullRequestScanForRepo(repo)
    return { ok: true }
  } catch (error) {
    return mutationFailure(error)
  }
}

export async function updateGiteaPullRequest(
  args: GiteaMutationArgs & { updates: GiteaPullRequestUpdate }
): Promise<GiteaMutationResult> {
  const resolved = await resolveGiteaRepo(args)
  if (!resolved) {
    return {
      ok: false,
      error: 'Gitea / Forgejo repository could not be resolved',
      errorCode: 'not_found'
    }
  }
  const { repo, baseUrl, repoPath } = resolved
  const body: { title?: string; state?: 'open' | 'closed' } = {}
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
  if (args.updates.state) {
    body.state = args.updates.state
  }
  if (args.updates.readyForReview) {
    if (args.updates.target === 'issue') {
      return {
        ok: false,
        error: 'Issues cannot be marked ready for review.',
        errorCode: 'validation'
      }
    }
    try {
      const pr = await requestJsonAtBase<RawGiteaPullRequest>(
        baseUrl,
        `/repos/${repoPath}/pulls/${args.prNumber}`
      )
      if (!pr) {
        return {
          ok: false,
          error: 'The pull request was not found on Gitea / Forgejo.',
          errorCode: 'not_found'
        }
      }
      if (args.updates.expectedTitle && pr.title !== args.updates.expectedTitle) {
        return {
          ok: false,
          error: 'The pull request title changed while marking it ready. Refresh and try again.',
          errorCode: 'conflict'
        }
      }
      const stripped = stripGiteaDraftPrefix(pr.title ?? '')
      if (!stripped) {
        return {
          ok: false,
          error: 'The pull request title is empty after removing the draft prefix.',
          errorCode: 'validation'
        }
      }
      body.title = stripped
    } catch (error) {
      return mutationFailure(error)
    }
  }
  if (Object.keys(body).length === 0) {
    return { ok: false, error: 'No pull request changes were provided.', errorCode: 'validation' }
  }
  try {
    const resource = args.updates.target === 'issue' ? 'issues' : 'pulls'
    await requestGiteaJson(baseUrl, `/repos/${repoPath}/${resource}/${args.prNumber}`, {
      method: 'PATCH',
      body
    })
    invalidateGiteaPullRequestScanForRepo(repo)
    return { ok: true }
  } catch (error) {
    return mutationFailure(error)
  }
}

export async function addGiteaPullRequestComment(
  args: GiteaMutationArgs & { body: string }
): Promise<GiteaCommentResult> {
  const resolved = await resolveGiteaRepo(args)
  if (!resolved) {
    return {
      ok: false,
      error: 'Gitea / Forgejo repository could not be resolved',
      errorCode: 'not_found'
    }
  }
  const body = args.body.trim()
  if (!body) {
    return { ok: false, error: 'The comment cannot be empty.', errorCode: 'validation' }
  }
  const { repo, baseUrl, repoPath } = resolved
  try {
    const raw = await requestGiteaJson<RawGiteaIssueComment>(
      baseUrl,
      `/repos/${repoPath}/issues/${args.prNumber}/comments`,
      { method: 'POST', body: { body } }
    )
    const comment = raw ? mapGiteaComment(raw, repo, args.prNumber) : null
    return comment
      ? { ok: true, comment }
      : { ok: false, error: 'Gitea / Forgejo returned an invalid comment.', errorCode: 'unknown' }
  } catch (error) {
    return { ok: false, ...classifyGiteaApiError(error) }
  }
}
