import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchCnbUserResult } from './user-request'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  })
}

describe('CNB credential probe', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('accepts a repo-scoped token that cannot read /user', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.endsWith('/user/token/introspect')) {
          return jsonResponse({ token_type: 'personal', scopes: ['repo-pr:rw', 'repo-issue:rw'] })
        }
        if (url.endsWith('/user')) {
          return new Response('', { status: 403 })
        }
        return new Response('', { status: 404 })
      })
    )

    await expect(
      fetchCnbUserResult({ apiBaseUrl: 'https://api.cnb.cool', token: 'repo-token' })
    ).resolves.toEqual({ ok: true, user: null })
  })

  it('rejects an unauthorized token', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 401 }))
    )

    await expect(
      fetchCnbUserResult({ apiBaseUrl: 'https://api.cnb.cool', token: 'bad' })
    ).resolves.toEqual({ ok: false, reason: 'rejected' })
  })
})
