import { getGiteaAuthConfig, normalizeGiteaApiBaseUrl, type GiteaAuthConfig } from './auth-config'
import { loadStoredGiteaCredential } from './credential-store'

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

function sameOrigin(left: string, right: string): boolean {
  try {
    return new URL(left).origin === new URL(right).origin
  } catch {
    return false
  }
}

/**
 * Environment credentials win. A stored token is used only for the origin it was saved
 * for, so a Settings URL change cannot forward it to a different server.
 */
export async function resolveGiteaAuthConfig(): Promise<GiteaAuthConfig> {
  const config = getGiteaAuthConfig()
  if (config.token) {
    return config
  }
  try {
    const { secret, metadata } = await loadStoredGiteaCredential({ force: true })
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
