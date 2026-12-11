import type { GiteeMutationFailureCode } from '../../shared/gitee/gitee-types'
import { readGiteeJson } from './api-request'

const MUTATION_TIMEOUT_MS = 20_000

export class GiteeApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message)
    this.name = 'GiteeApiError'
  }
}

export function classifyGiteeApiError(error: unknown): {
  errorCode: GiteeMutationFailureCode
  error: string
} {
  if (error instanceof GiteeApiError) {
    if (error.status === 0) {
      return {
        errorCode: 'unreachable',
        error: error.message || 'Could not reach Gitee.'
      }
    }
    if (error.status === 401) {
      return {
        errorCode: 'auth_required',
        error: 'Gitee authentication is required. Reconnect it in Settings > Integrations.'
      }
    }
    if (error.status === 403) {
      return {
        errorCode: 'forbidden',
        error: 'The Gitee token does not have permission for this action.'
      }
    }
    if (error.status === 404) {
      return {
        errorCode: 'not_found',
        error: 'The work item was not found on Gitee.'
      }
    }
    if (error.status === 405) {
      return {
        errorCode: 'not_mergeable',
        error:
          error.message ||
          'Gitee refused to merge this pull request. It may be blocked, conflicting, or still a draft.'
      }
    }
    if (error.status === 409) {
      return {
        errorCode: 'conflict',
        error: 'The pull request changed while this action ran. Refresh and try again.'
      }
    }
    if (error.status === 400 || error.status === 422) {
      return {
        errorCode: 'validation',
        error: error.message || 'Gitee rejected the request.'
      }
    }
    return {
      errorCode: 'unknown',
      error: error.message || 'Gitee could not complete the request.'
    }
  }
  const message = error instanceof Error ? error.message : String(error)
  return { errorCode: 'unreachable', error: message || 'Could not reach Gitee.' }
}

export async function requestGiteeMutation<T>(
  path: string,
  init: {
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'
    formData?: Record<string, string | number | boolean>
    timeoutMs?: number
  }
): Promise<T | null> {
  const result = await readGiteeJson<T>(path, {
    method: init.method,
    ...(init.formData === undefined ? {} : { formData: init.formData }),
    timeoutMs: init.timeoutMs ?? MUTATION_TIMEOUT_MS
  })
  if (!result.ok) {
    throw new GiteeApiError(result.status, result.message)
  }
  return result.data
}
