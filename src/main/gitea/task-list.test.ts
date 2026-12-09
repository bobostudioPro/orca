import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getGiteaRepoRef } from './repository-ref'
import { listGiteaIssues, listGiteaPullRequests } from './task-list'

vi.mock('./repository-ref', () => ({ getGiteaRepoRef: vi.fn() }))

const repo = {
  host: 'git.example.com',
  owner: 'owner',
  repo: 'repo',
  apiBaseUrl: 'https://git.example.com/api/v1',
  webBaseUrl: 'https://git.example.com',
  explicitHttpRemote: true
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  })
}

describe('Gitea task list service', () => {
  beforeEach(() => {
    vi.mocked(getGiteaRepoRef).mockResolvedValue(repo)
    vi.stubEnv('ORCA_GITEA_API_BASE_URL', 'https://git.example.com')
    vi.stubEnv('ORCA_GITEA_TOKEN', 'test-token')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.mocked(getGiteaRepoRef).mockReset()
  })

  it('lists pull requests with the expected query and reports another page', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL) =>
      jsonResponse([
        { number: 1, title: 'one', html_url: 'https://git.example.com/o/r/pulls/1' },
        { number: 2, title: 'two', html_url: 'https://git.example.com/o/r/pulls/2' }
      ])
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await listGiteaPullRequests({ repoPath: '/repo', limit: 2 })
    expect(result.items).toHaveLength(2)
    expect(result.hasMore).toBe(true)

    const url = new URL(String(fetchMock.mock.calls[0]?.[0]))
    expect(url.pathname).toBe('/api/v1/repos/owner/repo/pulls')
    expect(url.searchParams.get('state')).toBe('open')
    expect(url.searchParams.get('sort')).toBe('recentupdate')
    expect(url.searchParams.get('limit')).toBe('2')
  })

  it('asks the issues endpoint for issues only', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL) => jsonResponse([]))
    vi.stubGlobal('fetch', fetchMock)

    const result = await listGiteaIssues({ repoPath: '/repo', state: 'all', limit: 50 })
    expect(result.items).toEqual([])
    expect(result.hasMore).toBe(false)

    const url = new URL(String(fetchMock.mock.calls[0]?.[0]))
    expect(url.pathname).toBe('/api/v1/repos/owner/repo/issues')
    expect(url.searchParams.get('type')).toBe('issues')
    expect(url.searchParams.get('state')).toBe('all')
  })

  it('returns an empty list when the repo has no Gitea remote', async () => {
    vi.mocked(getGiteaRepoRef).mockResolvedValue(null)
    await expect(listGiteaPullRequests({ repoPath: '/repo' })).resolves.toMatchObject({
      items: [],
      hasMore: false
    })
  })

  it('classifies auth and network failures', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 401 }))
    )
    await expect(listGiteaPullRequests({ repoPath: '/repo' })).resolves.toMatchObject({
      error: { type: 'auth_required' }
    })

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline')
      })
    )
    await expect(listGiteaIssues({ repoPath: '/repo' })).resolves.toMatchObject({
      error: { type: 'unreachable' }
    })
  })
})
