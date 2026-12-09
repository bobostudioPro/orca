import {
  clearStoredGiteaCredential,
  getGiteaCredentialProtection,
  getStoredGiteaMetadata,
  hasStoredGiteaCredential,
  saveGiteaCredential
} from './credential-store'
import { getGiteaAuthConfig, normalizeGiteaApiBaseUrl } from './auth-config'
import { _resetGiteaPullRequestScanCache } from './pull-request-scan-cache'
import { fetchGiteaUserResult, giteaAccountNameFromUser } from './user-request'
import {
  giteaConnectFailure,
  type GiteaConnectArgs,
  type GiteaConnectResult,
  type GiteaConnectionStatus
} from '../../shared/gitea/gitea-credentials'

export type { GiteaConnectArgs, GiteaConnectResult, GiteaConnectionStatus }

function validBaseUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) {
    return null
  }
  try {
    const { protocol } = new URL(trimmed)
    return protocol === 'http:' || protocol === 'https:' ? normalizeGiteaApiBaseUrl(trimmed) : null
  } catch {
    return null
  }
}

export async function connectGitea(input: GiteaConnectArgs): Promise<GiteaConnectResult> {
  const baseUrl = validBaseUrl(input.baseUrl)
  const token = input.token.trim()
  if (!baseUrl || !token) {
    return giteaConnectFailure('invalidInput')
  }
  // Verify against the candidate server only; never the process-wide config.
  const result = await fetchGiteaUserResult({ apiBaseUrl: baseUrl, token })
  if (!result.ok) {
    return giteaConnectFailure(result.reason)
  }
  const account = giteaAccountNameFromUser(result.user)
  await saveGiteaCredential({ baseUrl, token, account })
  _resetGiteaPullRequestScanCache()
  return { ok: true, account }
}

export async function disconnectGitea(): Promise<void> {
  await clearStoredGiteaCredential()
  _resetGiteaPullRequestScanCache()
}

// Status reads must avoid keychain prompts.
export async function getGiteaConnectionStatus(): Promise<GiteaConnectionStatus> {
  const env = getGiteaAuthConfig()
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
  if (await hasStoredGiteaCredential()) {
    const metadata = await getStoredGiteaMetadata()
    return {
      configured: true,
      source: 'stored',
      account: metadata?.account ?? null,
      baseUrl: metadata?.baseUrl ?? env.apiBaseUrl,
      credentialProtection: await getGiteaCredentialProtection(),
      tokenConfigured: true
    }
  }
  return {
    configured: false,
    source: 'none',
    account: null,
    baseUrl: env.apiBaseUrl,
    credentialProtection: null,
    tokenConfigured: false
  }
}
