import { describe, expect, it } from 'vitest'
import { selectGitHubTaskRepos } from './task-repo-selection'

describe('selectGitHubTaskRepos', () => {
  it('keeps github.com remotes and drops Forgejo and unknown forges', () => {
    expect(
      selectGitHubTaskRepos([
        {
          id: 'panda',
          gitRemoteIdentity: {
            canonicalKey: 'github.com/bobostudioPro/PandaQueen',
            remoteName: 'origin',
            remoteUrl: 'https://github.com/bobostudioPro/PandaQueen'
          },
          repoIcon: {
            type: 'image',
            src: 'https://github.com/bobostudioPro.png?size=64',
            source: 'github',
            label: 'bobostudioPro/PandaQueen'
          }
        },
        {
          id: 'pagecat',
          gitRemoteIdentity: {
            canonicalKey: '192.236.149.107/bobostudio/PageCat',
            remoteName: 'origin',
            remoteUrl: 'http://192.236.149.107:3000/bobostudio/PageCat.git'
          }
        },
        {
          id: 'lumina',
          gitRemoteIdentity: {
            canonicalKey: 'cnb.cool/bobostudioX/lumina',
            remoteName: 'origin',
            remoteUrl: 'https://cnb.cool/bobostudioX/lumina'
          }
        }
      ]).map((repo) => repo.id)
    ).toEqual(['panda'])
  })
})
