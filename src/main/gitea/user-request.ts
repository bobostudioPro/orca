import { cancelUnreadResponseBody } from '../lib/unread-response-body'

export type RawGiteaUser = {
  login?: string | null
  username?: string | null
  full_name?: string | null
  avatar_url?: string | null
}

/** Network, server and decode failures do not prove the credentials are invalid. */
export type GiteaUserResult =
  | { ok: true; user: RawGiteaUser | null }
  | { ok: false; reason: 'rejected' | 'unreachable' }

export function giteaAccountNameFromUser(user: RawGiteaUser | null): string | null {
  return user?.login ?? user?.username ?? user?.full_name ?? null
}

export async function fetchGiteaUserResult(
  config: { apiBaseUrl: string; token: string },
  timeoutMs: number = 6000
): Promise<GiteaUserResult> {
  let response: Response
  try {
    response = await fetch(`${config.apiBaseUrl.replace(/\/+$/, '')}/user`, {
      headers: {
        Accept: 'application/json',
        Authorization: `token ${config.token}`
      },
      signal: AbortSignal.timeout(timeoutMs)
    })
  } catch {
    return { ok: false, reason: 'unreachable' }
  }
  if (response.status === 401 || response.status === 403) {
    await cancelUnreadResponseBody(response)
    return { ok: false, reason: 'rejected' }
  }
  if (!response.ok) {
    await cancelUnreadResponseBody(response)
    return { ok: false, reason: 'unreachable' }
  }
  try {
    const user: RawGiteaUser = await response.json()
    return { ok: true, user }
  } catch {
    return { ok: false, reason: 'unreachable' }
  }
}
