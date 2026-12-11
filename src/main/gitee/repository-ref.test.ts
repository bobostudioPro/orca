import { afterEach, describe, expect, it } from 'vitest'
import { _resetGiteeRepoRefCache, parseGiteeRepoRef } from './repository-ref'
import { encodedGiteeRepoPath, giteeWorkItemUrl } from './repo-path'

const FIXED_BASE = {
  host: 'gitee.com',
  owner: 'acme',
  repo: 'orca',
  apiBaseUrl: 'https://gitee.com/api/v5',
  webBaseUrl: 'https://gitee.com'
}

afterEach(() => {
  _resetGiteeRepoRefCache()
})

describe('parseGiteeRepoRef', () => {
  it('maps HTTPS, scp-like and SSH remotes onto the fixed v5 API and web base', () => {
    expect(parseGiteeRepoRef('https://gitee.com/acme/orca.git')).toEqual({
      ...FIXED_BASE,
      explicitHttpRemote: true
    })
    expect(parseGiteeRepoRef('git@gitee.com:acme/orca.git')).toEqual({
      ...FIXED_BASE,
      explicitHttpRemote: false
    })
    expect(parseGiteeRepoRef('ssh://git@gitee.com:22/acme/orca.git')).toEqual({
      ...FIXED_BASE,
      explicitHttpRemote: false
    })
    expect(parseGiteeRepoRef('https://www.gitee.com/acme/orca/')).toEqual({
      ...FIXED_BASE,
      explicitHttpRemote: true
    })
  })

  it('rejects lookalike hosts, non-default ports, nested paths and embedded credentials', () => {
    expect(parseGiteeRepoRef('https://gitee.com.evil.com/acme/orca.git')).toBeNull()
    expect(parseGiteeRepoRef('https://notgitee.com/acme/orca.git')).toBeNull()
    expect(parseGiteeRepoRef('https://gitee.com:8443/acme/orca.git')).toBeNull()
    expect(parseGiteeRepoRef('https://gitee.com/acme/orca/extra')).toBeNull()
    expect(parseGiteeRepoRef('https://user:pass@gitee.com/acme/orca.git')).toBeNull()
    expect(parseGiteeRepoRef('C:/Users/me/repos/acme/orca.git')).toBeNull()
    expect(parseGiteeRepoRef('https://github.com/acme/orca.git')).toBeNull()
    expect(parseGiteeRepoRef('git@github.com:acme/orca.git')).toBeNull()
  })

  it('encodes API paths and renders alphanumeric issue URLs', () => {
    const repo = parseGiteeRepoRef('git@gitee.com:acme/orca.git')
    expect(repo).not.toBeNull()
    expect(encodedGiteeRepoPath(repo!)).toBe('acme/orca')
    expect(giteeWorkItemUrl(repo!, 'pr', 14)).toBe('https://gitee.com/acme/orca/pulls/14')
    expect(giteeWorkItemUrl(repo!, 'issue', 'ICK4D6')).toBe(
      'https://gitee.com/acme/orca/issues/ICK4D6'
    )
  })
})
