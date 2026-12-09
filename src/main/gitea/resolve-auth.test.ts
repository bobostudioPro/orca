import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setGiteaApiBaseUrlResolver } from './auth-config'
import { loadStoredGiteaCredential } from './credential-store'
import { resolveGiteaAuthConfig } from './resolve-auth'

vi.mock('./credential-store', () => ({ loadStoredGiteaCredential: vi.fn() }))

const loadStored = vi.mocked(loadStoredGiteaCredential)
const STORED = 'stored' + '-token'
const ENV = 'env' + '-token'

function stored(baseUrl: string, token = STORED): Awaited<ReturnType<typeof loadStored>> {
  return {
    secret: { token, baseUrl },
    metadata: { version: 1, baseUrl, account: null, updatedAt: '' }
  }
}

describe('resolveGiteaAuthConfig', () => {
  beforeEach(() => {
    loadStored.mockResolvedValue({ secret: null, metadata: null })
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    setGiteaApiBaseUrlResolver(null)
    loadStored.mockReset()
  })

  it('prefers the environment token without decrypting the stored secret', async () => {
    vi.stubEnv('ORCA_GITEA_TOKEN', ENV)
    vi.stubEnv('ORCA_GITEA_API_BASE_URL', 'https://env.example')
    await expect(resolveGiteaAuthConfig()).resolves.toMatchObject({
      apiBaseUrl: 'https://env.example/api/v1',
      token: ENV
    })
    expect(loadStored).not.toHaveBeenCalled()
  })

  it('never sends a stored token to a different configured origin', async () => {
    vi.stubEnv('ORCA_GITEA_TOKEN', '')
    vi.stubEnv('ORCA_GITEA_API_BASE_URL', '')
    setGiteaApiBaseUrlResolver(() => 'https://settings.example')
    loadStored.mockResolvedValue(stored('https://other.example'))

    await expect(resolveGiteaAuthConfig()).resolves.toMatchObject({
      apiBaseUrl: 'https://settings.example/api/v1',
      token: null
    })
  })

  it('uses a stored token when the configured origin matches the saved server', async () => {
    vi.stubEnv('ORCA_GITEA_TOKEN', '')
    vi.stubEnv('ORCA_GITEA_API_BASE_URL', '')
    setGiteaApiBaseUrlResolver(() => 'https://gitea.example')
    loadStored.mockResolvedValue(stored('https://gitea.example'))

    await expect(resolveGiteaAuthConfig()).resolves.toMatchObject({
      apiBaseUrl: 'https://gitea.example/api/v1',
      token: STORED
    })
  })

  it('falls back to the stored base URL when nothing else configures one', async () => {
    vi.stubEnv('ORCA_GITEA_TOKEN', '')
    vi.stubEnv('ORCA_GITEA_API_BASE_URL', '')
    loadStored.mockResolvedValue(stored('https://stored.example'))

    await expect(resolveGiteaAuthConfig()).resolves.toEqual({
      apiBaseUrl: 'https://stored.example/api/v1',
      apiBaseUrlFromEnv: false,
      token: STORED
    })
  })
})
