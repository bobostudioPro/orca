import {
  GITEE_API_BASE_URL,
  GITEE_HOST,
  GITEE_WEB_BASE_URL
} from '../../shared/gitee/gitee-credentials'

export { GITEE_API_BASE_URL, GITEE_HOST, GITEE_WEB_BASE_URL }

export type GiteeAuthConfig = {
  token: string | null
}

export function giteeEnvValue(name: string): string | null {
  const value = process.env[name]?.trim() ?? ''
  return value.length > 0 ? value : null
}

export function getGiteeAuthConfig(): GiteeAuthConfig {
  return { token: giteeEnvValue('ORCA_GITEE_TOKEN') }
}

/** Gitee v5 lives on this exact HTTPS origin; anything else must never receive the token. */
export function isGiteeApiUrl(value: string | URL): boolean {
  try {
    const url = value instanceof URL ? value : new URL(value)
    return (
      url.protocol === 'https:' &&
      url.hostname === GITEE_HOST &&
      url.port === '' &&
      (url.pathname === '/api/v5' || url.pathname.startsWith('/api/v5/'))
    )
  } catch {
    return false
  }
}

/**
 * Gitee authenticates with a query token instead of an Authorization header. Only the official v5
 * API may carry it, and any caller-supplied access_token elsewhere is removed.
 */
export function applyGiteeAccessToken(url: URL, token: string | null): URL {
  if (token && isGiteeApiUrl(url)) {
    url.searchParams.set('access_token', token)
  } else {
    url.searchParams.delete('access_token')
  }
  return url
}
