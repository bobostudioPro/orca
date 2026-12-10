import { describe, expect, it } from 'vitest'
import { normalizeWorkspaceLinkedItem } from './workspace-linked-item'

describe('normalizeWorkspaceLinkedItem', () => {
  it('keeps a Gitea pull request so workspace create can attach it', () => {
    expect(
      normalizeWorkspaceLinkedItem({
        provider: 'gitea',
        type: 'pr',
        number: 6,
        title: 'Auk',
        url: 'https://git.example.com/acme/pagecat/pulls/6',
        repoId: 'repo-1'
      })
    ).toEqual({
      provider: 'gitea',
      type: 'pr',
      number: 6,
      title: 'Auk',
      url: 'https://git.example.com/acme/pagecat/pulls/6',
      repoId: 'repo-1'
    })
  })
})
