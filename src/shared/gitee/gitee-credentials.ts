import type { SecretAtRestProtection } from '../secure-storage/secret-at-rest-protection'

export const GITEE_HOST = 'gitee.com' as const
export const GITEE_API_BASE_URL = 'https://gitee.com/api/v5' as const
export const GITEE_WEB_BASE_URL = 'https://gitee.com' as const

export type GiteeConnectionStatus = {
  configured: boolean
  source: 'environment' | 'stored' | 'none'
  account: string | null
  credentialProtection: SecretAtRestProtection | null
  tokenConfigured: boolean
}

export type GiteeConnectArgs = {
  token: string
}

export type GiteeConnectFailureReason = 'invalidInput' | 'rejected' | 'unreachable'

export type GiteeConnectResult =
  | { ok: true; account: string | null }
  | { ok: false; reason: GiteeConnectFailureReason }

export function giteeConnectFailure(reason: GiteeConnectFailureReason): GiteeConnectResult {
  return { ok: false, reason }
}
