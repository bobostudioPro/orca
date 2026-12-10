import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseCnbRepoRef } from './repository-ref'

describe('parseCnbRepoRef', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('rejects an unknown self-hosted forge it would otherwise hijack from Gitea', () => {
    vi.stubEnv('ORCA_CNB_API_BASE_URL', '')
    expect(parseCnbRepoRef('http://192.236.149.107:3000/bobostudio/page-cat')).toBeNull()
  })

  it('accepts a self-hosted CNB host once it is configured', () => {
    vi.stubEnv('ORCA_CNB_API_BASE_URL', 'https://cnb.example.com')
    expect(parseCnbRepoRef('https://cnb.example.com/acme/lumina')).toMatchObject({
      host: 'cnb.example.com',
      owner: 'acme',
      repo: 'lumina'
    })
  })

  it('parses cnb.cool HTTPS remotes onto api.cnb.cool', () => {
    expect(parseCnbRepoRef('https://cnb.cool/bobostudioX/lumina.git')).toMatchObject({
      host: 'cnb.cool',
      owner: 'bobostudioX',
      repo: 'lumina',
      apiBaseUrl: 'https://api.cnb.cool',
      webBaseUrl: 'https://cnb.cool',
      explicitHttpRemote: true
    })
  })

  it('rejects GitHub remotes', () => {
    expect(parseCnbRepoRef('https://github.com/acme/orca.git')).toBeNull()
  })
})
