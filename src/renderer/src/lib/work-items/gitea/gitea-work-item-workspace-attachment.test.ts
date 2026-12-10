import { describe, expect, it } from 'vitest'
import type { Worktree } from '../../../../../shared/worktree/types'
import { findGiteaWorkItemWorkspaceAttachment } from './gitea-work-item-workspace-attachment'

function worktree(
  partial: Partial<Worktree> & Pick<Worktree, 'id' | 'repoId' | 'branch'>
): Worktree {
  return {
    displayName: partial.displayName ?? partial.id,
    comment: '',
    linkedIssue: null,
    linkedPR: null,
    linkedLinearIssue: null,
    isArchived: false,
    isUnread: false,
    isPinned: false,
    sortOrder: 0,
    lastActivityAt: 0,
    path: `/tmp/${partial.id}`,
    head: 'abc',
    isBare: false,
    isMainWorktree: false,
    ...partial
  }
}

describe('findGiteaWorkItemWorkspaceAttachment', () => {
  it('resumes a workspace linked to the Gitea PR', () => {
    const attached = worktree({
      id: 'repo-1::auk',
      repoId: 'repo-1',
      branch: 'bobostudio/auk',
      linkedGiteaPR: 6
    })
    expect(
      findGiteaWorkItemWorkspaceAttachment(
        [attached],
        'repo-1',
        'pr',
        6,
        'https://git.example.com/acme/pagecat/pulls/6'
      )?.id
    ).toBe('repo-1::auk')
  })

  it('resumes a workspace already checked out on the PR head branch', () => {
    const onBranch = worktree({
      id: 'repo-1::auk',
      repoId: 'repo-1',
      branch: 'refs/heads/bobostudio/auk'
    })
    expect(
      findGiteaWorkItemWorkspaceAttachment(
        [onBranch],
        'repo-1',
        'pr',
        6,
        'https://git.example.com/acme/pagecat/pulls/6',
        'bobostudio/auk'
      )?.id
    ).toBe('repo-1::auk')
  })
})
