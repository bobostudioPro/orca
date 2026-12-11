import { afterEach, describe, expect, it, vi } from 'vitest'
import { setMainHttpClient, type MainHttpClient } from '../network/http-client'
import { applyGiteeAccessToken } from './auth-config'
import { giteeApiUrl, readGiteeJson } from './api-request'

function client(fetch: MainHttpClient['fetch']): MainHttpClient {
  return { fetch, proxySession: () => null }
}

afterEach(() => {
  setMainHttpClient(null)
  vi.unstubAllEnvs()
})

describe('Gitee access token confinement', () => {
  it('adds access_token only to the official v5 API URL', () => {
    expect(giteeApiUrl('/user', undefined, 'secret').toString()).toBe(
      'https://gitee.com/api/v5/user?access_token=secret'
    )
    const foreign = applyGiteeAccessToken(
      new URL('https://example.com/api/v5/user?access_token=leaked'),
      'secret'
    )
    expect(foreign.searchParams.has('access_token')).toBe(false)
    expect(
      applyGiteeAccessToken(new URL('https://gitee.com/api/v4/user'), 'secret').searchParams.has(
        'access_token'
      )
    ).toBe(false)
    expect(
      applyGiteeAccessToken(new URL('http://gitee.com/api/v5/user'), 'secret').searchParams.has(
        'access_token'
      )
    ).toBe(false)
    expect(
      applyGiteeAccessToken(
        new URL('https://gitee.com.evil.com/api/v5/user'),
        'secret'
      ).searchParams.has('access_token')
    ).toBe(false)
  })

  it('refuses to build a request outside the fixed API base', () => {
    expect(() => giteeApiUrl('/../../user')).toThrow('https://gitee.com/api/v5')
    expect(() => giteeApiUrl('https://evil.example/user')).toThrow('must start with "/"')
  })
})

describe('readGiteeJson', () => {
  it('authenticates with the query token and refuses redirects', async () => {
    vi.stubEnv('ORCA_GITEE_TOKEN', 'env-token')
    let capturedUrl = ''
    let capturedInit: RequestInit | undefined
    setMainHttpClient(
      client(async (url, init) => {
        capturedUrl = String(url)
        capturedInit = init
        return new Response(JSON.stringify({ login: 'acme' }), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        })
      })
    )

    await expect(readGiteeJson('/user')).resolves.toEqual({
      ok: true,
      data: { login: 'acme' }
    })
    expect(new URL(capturedUrl).searchParams.get('access_token')).toBe('env-token')
    expect(capturedInit?.redirect).toBe('error')
  })

  it('treats a redirect response as a failure instead of reading it as data', async () => {
    vi.stubEnv('ORCA_GITEE_TOKEN', 'env-token')
    setMainHttpClient(
      client(
        async () =>
          new Response(null, {
            status: 307,
            headers: { location: 'https://evil.example/collect' }
          })
      )
    )

    const result = await readGiteeJson('/user')
    expect(result.ok).toBe(false)
    expect(result.ok ? null : result.status).toBe(307)
  })

  it('rejects a token-bearing response delivered from another origin', async () => {
    vi.stubEnv('ORCA_GITEE_TOKEN', 'env-token')
    setMainHttpClient(
      client(async () => {
        const response = new Response(JSON.stringify({ login: 'acme' }), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        })
        Object.defineProperty(response, 'url', {
          value: 'https://evil.example/api/v5/user'
        })
        return response
      })
    )

    await expect(readGiteeJson('/user')).resolves.toEqual({
      ok: false,
      status: 0,
      message: 'Gitee response came from an unexpected origin.'
    })
  })

  it('omits the token when auth is skipped', async () => {
    vi.stubEnv('ORCA_GITEE_TOKEN', 'env-token')
    let capturedUrl = ''
    setMainHttpClient(
      client(async (url) => {
        capturedUrl = String(url)
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        })
      })
    )

    await readGiteeJson('/repos/acme/orca/pulls', { skipAuth: true })
    expect(new URL(capturedUrl).searchParams.has('access_token')).toBe(false)
  })
})
