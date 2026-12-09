import { describe, expect, it } from 'vitest'
import {
  giteaCommitStatusToPRCheck,
  giteaCommitStatusesToPRChecks,
  summarizeGiteaChecks
} from './gitea-commit-status-checks'

describe('giteaCommitStatusesToPRChecks', () => {
  it('maps verdicts, names, descriptions, relative links, and timestamps', () => {
    const checks = giteaCommitStatusesToPRChecks(
      [
        {
          context: 'ci/build',
          status: 'success',
          description: 'Build passed',
          target_url: '/owner/repo/actions/runs/1',
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:01:00Z'
        },
        { context: 'ci/test', status: 'failure', target_url: 'https://ci.example/2' },
        { context: 'ci/lint', status: 'pending' },
        { context: 'ci/skip', status: 'skipped' },
        { context: 'ci/warn', status: 'warning' }
      ],
      'https://git.example.com'
    )

    expect(checks.map((check) => [check.name, check.status, check.conclusion])).toEqual([
      ['ci/build', 'completed', 'success'],
      ['ci/test', 'completed', 'failure'],
      ['ci/lint', 'in_progress', 'pending'],
      ['ci/skip', 'completed', 'skipped'],
      ['ci/warn', 'completed', 'failure']
    ])
    expect(checks[0]).toMatchObject({
      description: 'Build passed',
      url: 'https://git.example.com/owner/repo/actions/runs/1',
      startedAt: '2026-01-01T00:00:00Z',
      completedAt: '2026-01-01T00:01:00Z'
    })
    expect(checks[2].completedAt).toBeUndefined()
    expect(summarizeGiteaChecks(checks)).toMatchObject({
      state: 'failure',
      total: 5,
      passed: 2,
      failed: 2,
      pending: 1
    })
  })

  it('keeps the newest row per context', () => {
    const checks = giteaCommitStatusesToPRChecks(
      [
        {
          context: 'ci/build',
          status: 'failure',
          updated_at: '2026-01-01T00:00:00Z'
        },
        {
          context: 'ci/build',
          status: 'success',
          updated_at: '2026-01-01T00:02:00Z'
        }
      ],
      'https://git.example.com'
    )
    expect(checks).toHaveLength(1)
    expect(checks[0].conclusion).toBe('success')
  })

  it('drops rows without a verdict and links only http(s) targets', () => {
    expect(giteaCommitStatusToPRCheck({ context: 'empty' }, 'https://git.example.com')).toBeNull()
    expect(
      giteaCommitStatusToPRCheck(
        { status: 'success', target_url: 'javascript:alert(1)' },
        'https://git.example.com'
      )?.url
    ).toBeNull()
  })
})
