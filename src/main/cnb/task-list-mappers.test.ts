import { describe, expect, it } from 'vitest'
import { mapCnbIssueRow, mapCnbPullRequestRow, parseCnbNumber } from './task-list-mappers'
import type { CnbRepoRef } from './repository-ref'

const repo: CnbRepoRef = {
  host: 'cnb.cool',
  owner: 'acme',
  repo: 'lumina',
  apiBaseUrl: 'https://api.cnb.cool',
  webBaseUrl: 'https://cnb.cool',
  explicitHttpRemote: true
}

describe('CNB task list mappers', () => {
  it('parses string PR numbers and maps head refs', () => {
    expect(parseCnbNumber('12')).toBe(12)
    expect(
      mapCnbPullRequestRow(
        {
          number: '12',
          title: 'Fix lights',
          state: 'open',
          head: { ref: 'feat/lights', sha: 'abc' },
          author: { username: 'bob' }
        },
        repo
      )
    ).toMatchObject({
      type: 'pr',
      number: 12,
      title: 'Fix lights',
      headRef: 'feat/lights',
      headSha: 'abc',
      author: 'bob',
      url: 'https://cnb.cool/acme/lumina/-/pulls/12'
    })
  })

  it('maps issues', () => {
    expect(
      mapCnbIssueRow(
        { number: 3, title: 'Bug', state: 'closed', author: { nickname: 'Ada' } },
        repo
      )
    ).toMatchObject({ type: 'issue', number: 3, state: 'closed', author: 'Ada' })
  })
})
