import { describe, expect, it } from 'vitest'
import {
  mapGiteeIssueRow,
  mapGiteeMergeable,
  mapGiteePullRequestRow,
  mapGiteePullRequestState
} from './task-list-mappers'

describe('Gitee task-list boundary mapping', () => {
  it('maps a merged pull request with head, labels and reviewers', () => {
    expect(
      mapGiteePullRequestRow({
        number: 14,
        title: 'Fix footer',
        state: 'closed',
        merged_at: '2026-11-02T11:16:51+08:00',
        draft: false,
        mergeable: true,
        html_url: 'https://gitee.com/acme/orca/pulls/14',
        updated_at: '2026-11-02T11:16:51+08:00',
        user: { login: 'acme', avatar_url: 'https://gitee.com/avatar.png' },
        labels: [{ name: 'bug', color: 'DB2828' }],
        assignees: [{ login: 'reviewer' }],
        head: { ref: 'feature/footer', sha: 'abc123' }
      })
    ).toEqual({
      type: 'pr',
      number: 14,
      title: 'Fix footer',
      state: 'merged',
      url: 'https://gitee.com/acme/orca/pulls/14',
      updatedAt: '2026-11-02T11:16:51+08:00',
      author: 'acme',
      authorAvatarUrl: 'https://gitee.com/avatar.png',
      labels: [{ name: 'bug', color: '#db2828' }],
      mergeable: 'MERGEABLE',
      reviewers: ['reviewer'],
      headSha: 'abc123',
      headRef: 'feature/footer'
    })
  })

  it('keeps Gitee issue codes as strings and collapses progressing/rejected states', () => {
    const row = {
      number: 'ICK4D6',
      title: 'Crash on launch',
      state: 'progressing',
      html_url: 'https://gitee.com/acme/orca/issues/ICK4D6',
      updated_at: '2026-07-04T20:25:05+08:00',
      user: { login: 'acme', name: 'Acme', avatar_url: null },
      labels: []
    }
    expect(mapGiteeIssueRow(row)).toMatchObject({ type: 'issue', number: 'ICK4D6', state: 'open' })
    expect(mapGiteeIssueRow({ ...row, state: 'rejected' })).toMatchObject({
      type: 'issue',
      number: 'ICK4D6',
      state: 'closed'
    })
  })

  it('drops rows without a number, title or URL', () => {
    expect(mapGiteePullRequestRow({ number: 1, title: '' })).toBeNull()
    expect(mapGiteeIssueRow({ title: 'Missing code', html_url: 'https://gitee.com/x' })).toBeNull()
    expect(mapGiteeIssueRow(null)).toBeNull()
  })

  it('maps merged/closed/draft precedence and mergeability', () => {
    expect(mapGiteePullRequestState({ state: 'closed', merged_at: '2026-01-01' })).toBe('merged')
    expect(mapGiteePullRequestState({ state: 'merged' })).toBe('merged')
    expect(mapGiteePullRequestState({ state: 'closed', draft: true })).toBe('closed')
    expect(mapGiteePullRequestState({ state: 'open', draft: true })).toBe('draft')
    expect(mapGiteeMergeable({ mergeable: false, draft: true })).toBe('UNKNOWN')
    expect(mapGiteeMergeable({ mergeable: false })).toBe('CONFLICTING')
  })
})
