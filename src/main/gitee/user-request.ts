import { mainSessionFetch } from '../network/main-session-fetch'
import { cancelUnreadResponseBody } from '../lib/unread-response-body'
import { asRecord, asTrimmedString } from './boundary'
import { giteeApiUrl } from './api-request'

export type RawGiteeUser = {
  login: string | null
  name: string | null
  avatar_url: string | null
}

/** Network, server and decode failures do not prove the credentials are invalid. */
export type GiteeUserResult =
  | { ok: true; user: RawGiteeUser }
  | { ok: false; reason: 'rejected' | 'unreachable' }

export function giteeAccountNameFromUser(user: RawGiteeUser | null): string | null {
  return user?.login ?? user?.name ?? null
}

function parseUser(value: unknown): RawGiteeUser | null {
  const record = asRecord(value)
  return record
    ? {
        login: asTrimmedString(record.login),
        name: asTrimmedString(record.name),
        avatar_url: asTrimmedString(record.avatar_url)
      }
    : null
}

export async function fetchGiteeUserResult(
  config: { token: string; timeoutMs?: number },
  timeoutMs: number = 6000
): Promise<GiteeUserResult> {
  let response: Response
  try {
    response = await mainSessionFetch(giteeApiUrl('/user', undefined, config.token), {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(config.timeoutMs ?? timeoutMs)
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
    const user = parseUser(await response.json())
    return user ? { ok: true, user } : { ok: false, reason: 'unreachable' }
  } catch {
    return { ok: false, reason: 'unreachable' }
  }
}
