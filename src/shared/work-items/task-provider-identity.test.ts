import { describe, expect, it } from 'vitest'
import {
  areTaskProviderIdentitiesEqual,
  normalizeTaskProviderIdentity,
  taskProviderIdentityCachePart
} from './task-provider-identity'

describe('Gitea task provider identity', () => {
  it('normalizes a host/owner/repo identity', () => {
    expect(
      normalizeTaskProviderIdentity('gitea', {
        provider: 'gitea',
        host: ' git.example.com ',
        owner: 'owner',
        repo: 'repo'
      })
    ).toEqual({ provider: 'gitea', host: 'git.example.com', owner: 'owner', repo: 'repo' })
  })

  it('keys the cache by host, owner and repo', () => {
    expect(
      taskProviderIdentityCachePart({
        provider: 'gitea',
        host: 'git.example.com',
        owner: 'owner',
        repo: 'repo'
      })
    ).toBe('git.example.com/owner/repo')
  })

  it('compares identities by their identifying fields', () => {
    expect(
      areTaskProviderIdentitiesEqual(
        { provider: 'gitea', host: 'a', owner: 'o', repo: 'r' },
        { provider: 'gitea', host: 'a', owner: 'o', repo: 'r' }
      )
    ).toBe(true)
    expect(
      areTaskProviderIdentitiesEqual(
        { provider: 'gitea', host: 'a', owner: 'o', repo: 'r' },
        { provider: 'gitea', host: 'b', owner: 'o', repo: 'r' }
      )
    ).toBe(false)
  })
})
