import type { SecretAtRestProtection } from '../secure-storage/secret-at-rest-protection'

export type GiteaConnectionStatus = {
  configured: boolean
  source: 'environment' | 'stored' | 'none'
  account: string | null
  baseUrl: string | null
  credentialProtection: SecretAtRestProtection | null
  tokenConfigured: boolean
}

export type GiteaConnectArgs = {
  baseUrl: string
  token: string
}

export type GiteaConnectFailureReason = 'invalidInput' | 'rejected' | 'unreachable'

export type GiteaConnectResult =
  | { ok: true; account: string | null }
  | { ok: false; reason: GiteaConnectFailureReason }

export function giteaConnectFailure(reason: GiteaConnectFailureReason): GiteaConnectResult {
  return { ok: false, reason }
}
