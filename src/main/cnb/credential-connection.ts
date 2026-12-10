import {
  clearStoredCnbCredential,
  getCnbCredentialProtection,
  getStoredCnbMetadata,
  hasStoredCnbCredential,
  saveCnbCredential
} from './credential-store'
import { getCnbAuthConfig, normalizeCnbApiBaseUrl } from './auth-config'
import { fetchCnbUserResult, cnbAccountNameFromUser } from './user-request'
import {
  cnbConnectFailure,
  type CnbConnectArgs,
  type CnbConnectResult,
  type CnbConnectionStatus
} from '../../shared/cnb/cnb-credentials'

export type { CnbConnectArgs, CnbConnectResult, CnbConnectionStatus }

function validBaseUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) {
    return null
  }
  try {
    const { protocol } = new URL(trimmed)
    return protocol === 'http:' || protocol === 'https:' ? normalizeCnbApiBaseUrl(trimmed) : null
  } catch {
    return null
  }
}

export async function connectCnb(input: CnbConnectArgs): Promise<CnbConnectResult> {
  const baseUrl = validBaseUrl(input.baseUrl)
  const token = input.token.trim()
  if (!baseUrl || !token) {
    return cnbConnectFailure('invalidInput')
  }
  const result = await fetchCnbUserResult({ apiBaseUrl: baseUrl, token })
  if (!result.ok) {
    return cnbConnectFailure(result.reason)
  }
  const account = cnbAccountNameFromUser(result.user)
  await saveCnbCredential({ baseUrl, token, account })
  return { ok: true, account }
}

export async function disconnectCnb(): Promise<void> {
  await clearStoredCnbCredential()
}

export async function getCnbConnectionStatus(): Promise<CnbConnectionStatus> {
  const env = getCnbAuthConfig()
  if (env.token) {
    return {
      configured: true,
      source: 'environment',
      account: null,
      baseUrl: env.apiBaseUrl,
      credentialProtection: null,
      tokenConfigured: true
    }
  }
  if (await hasStoredCnbCredential()) {
    const metadata = await getStoredCnbMetadata()
    return {
      configured: true,
      source: 'stored',
      account: metadata?.account ?? null,
      baseUrl: metadata?.baseUrl ?? env.apiBaseUrl,
      credentialProtection: await getCnbCredentialProtection(),
      tokenConfigured: true
    }
  }
  return {
    configured: Boolean(env.apiBaseUrl),
    source: 'none',
    account: null,
    baseUrl: env.apiBaseUrl,
    credentialProtection: null,
    tokenConfigured: false
  }
}
