import type { SecretAtRestProtection } from '../secure-storage/secret-at-rest-protection'

export type CnbConnectionStatus = {
  configured: boolean
  source: 'environment' | 'stored' | 'none'
  account: string | null
  baseUrl: string | null
  credentialProtection: SecretAtRestProtection | null
  tokenConfigured: boolean
}

export type CnbConnectArgs = {
  baseUrl: string
  token: string
}

export type CnbConnectFailureReason = 'invalidInput' | 'rejected' | 'unreachable'

export type CnbConnectResult =
  | { ok: true; account: string | null }
  | { ok: false; reason: CnbConnectFailureReason }

export function cnbConnectFailure(reason: CnbConnectFailureReason): CnbConnectResult {
  return { ok: false, reason }
}
