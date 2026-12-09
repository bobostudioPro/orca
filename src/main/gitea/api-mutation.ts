import { cancelUnreadResponseBody } from '../lib/unread-response-body'
import { giteaAuthHeadersForBaseUrl } from './auth-config'
import { resolveGiteaAuthConfig } from './resolve-auth'
import type { GiteaMutationFailureCode } from '../../shared/gitea/gitea-types'

const MUTATION_TIMEOUT_MS = 20_000

export class GiteaApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message)
    this.name = 'GiteaApiError'
  }
}

export function classifyGiteaApiError(error: unknown): {
  errorCode: GiteaMutationFailureCode
  error: string
} {
  if (error instanceof GiteaApiError) {
    if (error.status === 0) {
      return {
        errorCode: 'unreachable',
        error: error.message || 'Could not reach Gitea / Forgejo.'
      }
    }
    if (error.status === 401) {
      return {
        errorCode: 'auth_required',
        error:
          'Gitea / Forgejo authentication is required. Reconnect it in Settings > Integrations.'
      }
    }
    if (error.status === 403) {
      return {
        errorCode: 'forbidden',
        error: 'The Gitea / Forgejo token does not have permission for this action.'
      }
    }
    if (error.status === 404) {
      return {
        errorCode: 'not_found',
        error: 'The pull request was not found on Gitea / Forgejo.'
      }
    }
    if (error.status === 405) {
      return {
        errorCode: 'not_mergeable',
        error:
          error.message ||
          'Gitea / Forgejo refused to merge this pull request. It may be blocked, conflicting, or still a draft.'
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
        error: error.message || 'Gitea / Forgejo rejected the request.'
      }
    }
    return {
      errorCode: 'unknown',
      error: error.message || 'Gitea / Forgejo could not complete the request.'
    }
  }
  const message = error instanceof Error ? error.message : String(error)
  return { errorCode: 'unreachable', error: message || 'Could not reach Gitea / Forgejo.' }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json()
    return body && typeof body === 'object' && 'message' in body && typeof body.message === 'string'
      ? body.message
      : ''
  } catch {
    return ''
  }
}

export async function requestGiteaJson<T>(
  baseUrl: string,
  path: string,
  init: { method: 'POST' | 'PATCH' | 'DELETE'; body?: unknown; timeoutMs?: number }
): Promise<T | null> {
  const config = await resolveGiteaAuthConfig()
  const url = new URL(`${baseUrl.replace(/\/+$/, '')}${path}`)
  let response: Response
  try {
    response = await fetch(url, {
      method: init.method,
      headers: {
        Accept: 'application/json',
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...giteaAuthHeadersForBaseUrl(baseUrl, config)
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(init.timeoutMs ?? MUTATION_TIMEOUT_MS)
    })
  } catch (error) {
    throw new GiteaApiError(0, error instanceof Error ? error.message : String(error))
  }
  if (!response.ok) {
    const message = await readErrorMessage(response)
    if (!message) {
      await cancelUnreadResponseBody(response)
    }
    throw new GiteaApiError(response.status, message)
  }
  if (response.status === 204) {
    return null
  }
  try {
    const data: T = await response.json()
    return data
  } catch {
    return null
  }
}
