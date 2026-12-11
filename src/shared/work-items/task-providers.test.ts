import { describe, expect, it } from 'vitest'
import {
  filterAvailableTaskProviders,
  isTaskProvider,
  normalizeVisibleTaskProviders
} from './task-providers'

describe('Gitea task provider availability', () => {
  it('recognizes the gitea provider', () => {
    expect(isTaskProvider('gitea')).toBe(true)
  })

  it('hides gitea until a server is configured', () => {
    expect(
      filterAvailableTaskProviders(['github', 'gitea'], {
        gitlabInstalled: false,
        linearConnected: false,
        giteaConfigured: false
      })
    ).toEqual(['github'])
    expect(
      filterAvailableTaskProviders(['github', 'gitea'], {
        gitlabInstalled: false,
        linearConnected: false,
        giteaConfigured: true
      })
    ).toEqual(['github', 'gitea'])
  })

  it('keeps gitea in a normalized visible list', () => {
    expect(normalizeVisibleTaskProviders(['gitea'])).toEqual(['gitea'])
  })
})

describe('CNB task provider availability', () => {
  it('hides cnb until a server is configured', () => {
    expect(
      filterAvailableTaskProviders(['github', 'cnb'], {
        gitlabInstalled: false,
        linearConnected: false,
        cnbConfigured: false
      })
    ).toEqual(['github'])
    expect(
      filterAvailableTaskProviders(['github', 'cnb'], {
        gitlabInstalled: false,
        linearConnected: false,
        cnbConfigured: true
      })
    ).toEqual(['github', 'cnb'])
  })
})

describe('Gitee task provider availability', () => {
  it('recognizes the gitee provider', () => {
    expect(isTaskProvider('gitee')).toBe(true)
  })

  it('hides gitee until it is configured', () => {
    expect(
      filterAvailableTaskProviders(['github', 'gitee'], {
        gitlabInstalled: false,
        linearConnected: false,
        giteeConfigured: false
      })
    ).toEqual(['github'])
    expect(
      filterAvailableTaskProviders(['github', 'gitee'], {
        gitlabInstalled: false,
        linearConnected: false,
        giteeConfigured: true
      })
    ).toEqual(['github', 'gitee'])
  })

  it('keeps gitee in a normalized visible list', () => {
    expect(normalizeVisibleTaskProviders(['gitee'])).toEqual(['gitee'])
  })
})
