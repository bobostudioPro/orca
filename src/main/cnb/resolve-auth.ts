import { getCnbAuthConfig, normalizeCnbApiBaseUrl, type CnbAuthConfig } from './auth-config'
import { loadStoredCnbCredential } from './credential-store'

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

function sameOrigin(left: string, right: string): boolean {
  try {
    return new URL(left).origin === new URL(right).origin
  } catch {
    return false
  }
}

export async function resolveCnbAuthConfig(): Promise<CnbAuthConfig> {
  const config = getCnbAuthConfig()
  if (config.token) {
    return config
  }
  try {
    const { secret, metadata } = await loadStoredCnbCredential({ force: true })
    const token = secret?.token?.trim()
    if (!token) {
      return config
    }
    const storedBase = validBaseUrl(metadata?.baseUrl ?? secret?.baseUrl)
    if (config.apiBaseUrl) {
      return storedBase && sameOrigin(config.apiBaseUrl, storedBase) ? { ...config, token } : config
    }
    return storedBase ? { apiBaseUrl: storedBase, apiBaseUrlFromEnv: false, token } : config
  } catch {
    return config
  }
}
