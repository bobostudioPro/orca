import { describe, expect, it } from 'vitest'
import type { Worktree } from '../../../../../shared/worktree/types'
import { findGiteeWorkItemWorkspaceAttachment } from './gitee-work-item-workspace-attachment'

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

describe('findGiteeWorkItemWorkspaceAttachment', () => {
  it('resumes a workspace linked by the Gitee PR URL', () => {
    const attached = worktree({
      id: 'repo-1::auk',
      repoId: 'repo-1',
      branch: 'bobostudio/auk',
      linkedItems: [
        {
          provider: 'gitee',
          type: 'pr',
          number: 6,
          url: 'https://gitee.com/acme/pagecat/pulls/6'
        }
      ]
    })
    expect(
      findGiteeWorkItemWorkspaceAttachment(
        [attached],
        'repo-1',
        'pr',
        6,
        'https://gitee.com/acme/pagecat/pulls/6'
      )?.id
    ).toBe('repo-1::auk')
  })

  it('matches a Gitee issue by its alphanumeric URL even when the stored number is unknown', () => {
    const attached = worktree({
      id: 'repo-1::auk',
      repoId: 'repo-1',
      branch: 'bobostudio/auk',
      linkedItems: [
        {
          provider: 'gitee',
          type: 'issue',
          number: 0,
          identifier: 'ICK4D6',
          url: 'https://gitee.com/acme/pagecat/issues/ICK4D6'
        }
      ]
    })
    expect(
      findGiteeWorkItemWorkspaceAttachment(
        [attached],
        'repo-1',
        'issue',
        'ICK4D6',
        'https://gitee.com/acme/pagecat/issues/ICK4D6'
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
      findGiteeWorkItemWorkspaceAttachment(
        [onBranch],
        'repo-1',
        'pr',
        6,
        'https://gitee.com/acme/pagecat/pulls/6',
        'bobostudio/auk'
      )?.id
    ).toBe('repo-1::auk')
  })
})
