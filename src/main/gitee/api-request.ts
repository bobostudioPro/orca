import { cancelUnreadResponseBody } from '../lib/unread-response-body'
import { mainSessionFetch } from '../network/main-session-fetch'
import { asRecord } from './boundary'
import { GITEE_API_BASE_URL, applyGiteeAccessToken, isGiteeApiUrl } from './auth-config'
import { resolveGiteeAuthConfig } from './resolve-auth'

const REQUEST_TIMEOUT_MS = 8000

export type GiteeHttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type GiteeRequestOptions = {
  searchParams?: Record<string, string | number | boolean>
  timeoutMs?: number
  allowNotFound?: true
  skipAuth?: boolean
  method?: GiteeHttpMethod
  body?: unknown
  formData?: Record<string, string | number | boolean>
}

export type GiteeJsonResult<T> =
  | { ok: true; data: T | null }
  | { ok: false; status: number; message: string }

/** The reference data fixes the API base, so callers cannot aim a request at another host. */
export function giteeApiUrl(
  path: string,
  searchParams?: GiteeRequestOptions['searchParams'],
  token?: string | null
): URL {
  if (!path.startsWith('/')) {
    throw new Error('Gitee API paths must start with "/".')
  }
  const url = new URL(`${GITEE_API_BASE_URL}${path}`)
  if (!isGiteeApiUrl(url)) {
    throw new Error('Gitee API requests must stay under https://gitee.com/api/v5.')
  }
  for (const [key, value] of Object.entries(searchParams ?? {})) {
    url.searchParams.set(key, String(value))
  }
  return applyGiteeAccessToken(url, token ?? null)
}

async function readGiteeErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json()
    const record = asRecord(body)
    for (const key of ['message', 'error_description', 'error']) {
      const value = record?.[key]
      if (typeof value === 'string' && value.trim().length > 0) {
        return value.trim()
      }
    }
    return ''
  } catch {
    return ''
  }
}

/**
 * Every Gitee call goes through the app's session fetch. Redirects are refused because the
 * access_token rides in the query string and must never replay against another origin.
 */
export async function readGiteeJson<T>(
  path: string,
  options: GiteeRequestOptions = {}
): Promise<GiteeJsonResult<T>> {
  const config = options.skipAuth ? { token: null } : await resolveGiteeAuthConfig()
  let url: URL
  try {
    url = giteeApiUrl(path, options.searchParams, config.token)
  } catch (error) {
    return { ok: false, status: 0, message: error instanceof Error ? error.message : String(error) }
  }
  const headers: Record<string, string> = { Accept: 'application/json' }
  const useForm = options.formData !== undefined
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  } else if (useForm) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded'
  }
  const requestBody =
    options.body !== undefined
      ? JSON.stringify(options.body)
      : useForm
        ? new URLSearchParams(
            Object.entries(options.formData ?? {}).map(([key, value]) => [key, String(value)])
          ).toString()
        : undefined

  let response: Response
  try {
    response = await mainSessionFetch(url, {
      method: options.method ?? 'GET',
      headers,
      ...(requestBody === undefined ? {} : { body: requestBody }),
      redirect: 'error',
      signal: AbortSignal.timeout(options.timeoutMs ?? REQUEST_TIMEOUT_MS)
    })
  } catch (error) {
    return {
      ok: false,
      status: 0,
      message: error instanceof Error ? error.message : String(error)
    }
  }

  // Defense in depth for transports that ignore redirect:'error' while replaying the query token.
  if (config.token && response.url && !isGiteeApiUrl(response.url)) {
    await cancelUnreadResponseBody(response)
    return {
      ok: false,
      status: 0,
      message: 'Gitee response came from an unexpected origin.'
    }
  }

  if (!response.ok) {
    if (options.allowNotFound === true && response.status === 404) {
      await cancelUnreadResponseBody(response)
      return { ok: true, data: null }
    }
    const message = await readGiteeErrorMessage(response)
    if (!message) {
      await cancelUnreadResponseBody(response)
    }
    return { ok: false, status: response.status, message }
  }
  if (response.status === 204) {
    return { ok: true, data: null }
  }
  try {
    const data: T = await response.json()
    return { ok: true, data }
  } catch {
    return { ok: false, status: response.status, message: 'Gitee returned invalid JSON.' }
  }
}

export class GiteeRequestError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message)
    this.name = 'GiteeRequestError'
  }
}

export async function requestGitee<T>(
  path: string,
  options: GiteeRequestOptions = {},
  throwOnFailure = false
): Promise<T | null> {
  const result = await readGiteeJson<T>(path, options)
  if (result.ok) {
    if (result.data === null && throwOnFailure && options.allowNotFound !== true) {
      throw new GiteeRequestError(0, 'Gitee returned an empty response')
    }
    return result.data
  }
  if (throwOnFailure) {
    throw new GiteeRequestError(
      result.status,
      result.message || `Gitee request failed: HTTP ${result.status}`
    )
  }
  return null
}

export const requestGiteeJson = requestGitee
