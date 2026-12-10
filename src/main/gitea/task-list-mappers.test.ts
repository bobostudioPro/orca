import { describe, expect, it } from 'vitest'
import { mapGiteaIssueRow, mapGiteaPullRequestRow } from './task-list-mappers'

describe('Gitea task list mappers', () => {
  it('maps a pull request with author, labels, mergeability and head sha', () => {
    expect(
      mapGiteaPullRequestRow({
        number: 7,
        title: 'Fix the thing',
        state: 'open',
        html_url: 'https://git.example.com/o/r/pulls/7',
        updated_at: '2026-01-01T00:00:00Z',
        mergeable: true,
        user: { login: 'alice', avatar_url: 'https://git.example.com/a.png' },
        labels: [{ name: 'bug', color: 'ed9121' }],
        requested_reviewers: [{ login: 'carol' }, { full_name: 'Dan' }, { login: '' }],
        head: { sha: 'abc123', ref: 'bobostudio/auk' }
      })
    ).toMatchObject({
      type: 'pr',
      number: 7,
      state: 'open',
      author: 'alice',
      authorAvatarUrl: 'https://git.example.com/a.png',
      mergeable: 'MERGEABLE',
      reviewers: ['carol', 'Dan'],
      headSha: 'abc123',
      headRef: 'bobostudio/auk',
      labels: [{ name: 'bug', color: '#ed9121' }]
    })
  })

  it('maps draft and merged pull requests', () => {
    expect(
      mapGiteaPullRequestRow({ number: 1, title: 'd', html_url: 'u', draft: true })?.state
    ).toBe('draft')
    expect(
      mapGiteaPullRequestRow({ number: 2, title: 'm', html_url: 'u', merged: true })?.state
    ).toBe('merged')
  })

  it('drops pull requests returned by the issues endpoint and maps issues', () => {
    expect(mapGiteaIssueRow({ number: 3, title: 'pr', html_url: 'u', pull_request: {} })).toBeNull()
    expect(
      mapGiteaIssueRow({
        number: 4,
        title: 'issue',
        state: 'closed',
        html_url: 'https://git.example.com/o/r/issues/4',
        user: { full_name: 'Bob' },
        labels: [{ name: 'docs', color: 'not-a-color' }]
      })
    ).toMatchObject({
      type: 'issue',
      state: 'closed',
      author: 'Bob',
      labels: [{ name: 'docs', color: '#8b949e' }]
    })
  })

  it('rejects malformed rows', () => {
    expect(mapGiteaPullRequestRow({ title: 'no number', html_url: 'u' })).toBeNull()
    expect(mapGiteaIssueRow({ number: 1, title: 'no url' })).toBeNull()
  })
})
