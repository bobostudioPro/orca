import { cancelUnreadResponseBody } from '../lib/unread-response-body'
import { CNB_API_ACCEPT } from './auth-config'

export type RawCnbUser = {
  username?: string | null
  nickname?: string | null
  avatar?: string | null
}

export type CnbUserResult =
  | { ok: true; user: RawCnbUser | null }
  | { ok: false; reason: 'rejected' | 'unreachable' }

export function cnbAccountNameFromUser(user: RawCnbUser | null): string | null {
  return user?.username ?? user?.nickname ?? null
}

function cnbAuthHeaders(token: string): Record<string, string> {
  return {
    Accept: CNB_API_ACCEPT,
    Authorization: `Bearer ${token}`
  }
}

async function fetchCnbPath(
  apiBaseUrl: string,
  path: string,
  token: string,
  timeoutMs: number
): Promise<Response | null> {
  try {
    return await fetch(`${apiBaseUrl.replace(/\/+$/, '')}${path}`, {
      headers: cnbAuthHeaders(token),
      signal: AbortSignal.timeout(timeoutMs)
    })
  } catch {
    return null
  }
}

async function readCnbUser(response: Response): Promise<CnbUserResult> {
  try {
    const user: RawCnbUser = await response.json()
    return { ok: true, user }
  } catch {
    return { ok: false, reason: 'unreachable' }
  }
}

/** GET /user needs account-profile:r; repo-pr / repo-issue tokens still introspect. */
async function fetchCnbProfile(
  config: { apiBaseUrl: string; token: string },
  timeoutMs: number
): Promise<RawCnbUser | null> {
  const response = await fetchCnbPath(config.apiBaseUrl, '/user', config.token, timeoutMs)
  if (!response) {
    return null
  }
  if (!response.ok) {
    await cancelUnreadResponseBody(response)
    return null
  }
  const result = await readCnbUser(response)
  return result.ok ? result.user : null
}

export async function fetchCnbUserResult(
  config: { apiBaseUrl: string; token: string },
  timeoutMs: number = 6000
): Promise<CnbUserResult> {
  const introspect = await fetchCnbPath(
    config.apiBaseUrl,
    '/user/token/introspect',
    config.token,
    timeoutMs
  )
  if (introspect?.status === 401) {
    await cancelUnreadResponseBody(introspect)
    return { ok: false, reason: 'rejected' }
  }
  if (introspect?.ok) {
    await cancelUnreadResponseBody(introspect)
    return { ok: true, user: await fetchCnbProfile(config, timeoutMs) }
  }
  if (introspect) {
    await cancelUnreadResponseBody(introspect)
  }

  const response = await fetchCnbPath(config.apiBaseUrl, '/user', config.token, timeoutMs)
  if (!response) {
    return { ok: false, reason: 'unreachable' }
  }
  if (response.status === 401) {
    await cancelUnreadResponseBody(response)
    return { ok: false, reason: 'rejected' }
  }
  // 403: token is valid, missing account-profile:r.
  if (response.status === 403) {
    await cancelUnreadResponseBody(response)
    return { ok: true, user: null }
  }
  if (!response.ok) {
    await cancelUnreadResponseBody(response)
    return { ok: false, reason: 'unreachable' }
  }
  return readCnbUser(response)
}
