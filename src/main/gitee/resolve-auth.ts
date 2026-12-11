import { getGiteeAuthConfig, type GiteeAuthConfig } from './auth-config'
import { loadStoredGiteeCredential } from './credential-store'

/** The environment token wins; a stored token is used only because Gitee has one fixed service. */
export async function resolveGiteeAuthConfig(): Promise<GiteeAuthConfig> {
  const config = getGiteeAuthConfig()
  if (config.token) {
    return config
  }
  try {
    const { secret } = await loadStoredGiteeCredential({ force: true })
    const token = secret?.token?.trim()
    return token ? { token } : config
  } catch {
    return config
  }
}
