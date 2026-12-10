import { cancelUnreadResponseBody } from '../lib/unread-response-body'
import { CNB_API_ACCEPT, cnbAuthHeadersForBaseUrl } from './auth-config'
import { resolveCnbAuthConfig } from './resolve-auth'

const REQUEST_TIMEOUT_MS = 8000

export type CnbRequestOptions = {
  searchParams?: Record<string, string | number>
  timeoutMs?: number
  allowNotFound?: true
  skipAuth?: boolean
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
}

function apiUrl(
  baseUrl: string,
  path: string,
  searchParams?: CnbRequestOptions['searchParams']
): URL {
  const url = new URL(`${baseUrl.replace(/\/+$/, '')}${path}`)
  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      url.searchParams.set(key, String(value))
    }
  }
  return url
}

export async function requestJsonAtBase<T>(
  baseUrl: string,
  path: string,
  options: CnbRequestOptions = {},
  throwOnFailure = false
): Promise<T | null> {
  const config = options.skipAuth ? { apiBaseUrl: null, token: null } : await resolveCnbAuthConfig()
  try {
    const headers: Record<string, string> = {
      Accept: CNB_API_ACCEPT,
      ...cnbAuthHeadersForBaseUrl(baseUrl, config)
    }
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json'
    }
    const response = await fetch(apiUrl(baseUrl, path, options.searchParams), {
      method: options.method ?? 'GET',
      headers,
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      signal: AbortSignal.timeout(options.timeoutMs ?? REQUEST_TIMEOUT_MS)
    })
    if (!response.ok) {
      await cancelUnreadResponseBody(response)
      if (throwOnFailure && !(options.allowNotFound === true && response.status === 404)) {
        throw new Error(`CNB request failed: HTTP ${response.status}`)
      }
      return null
    }
    if (response.status === 204) {
      return null
    }
    const data: T | null = await response.json()
    if (data === null && throwOnFailure) {
      throw new Error('CNB returned an empty response')
    }
    return data
  } catch (error) {
    if (throwOnFailure) {
      throw error
    }
    return null
  }
}
