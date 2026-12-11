import { describe, expect, it } from 'vitest'
import { migrateLoadedTaskProviderSettings } from './migrate-task-provider-visibility'

describe('migrateLoadedTaskProviderSettings', () => {
  it('adds CNB to an existing profile once, then keeps a later opt-out', () => {
    let saves = 0
    const migrated = migrateLoadedTaskProviderSettings({
      visibleTaskProviders: ['github'],
      defaultTaskSource: 'github',
      jiraDefaulted: true,
      giteaDefaulted: true,
      giteeDefaulted: true,
      cnbDefaulted: false,
      markNeedsSave: () => {
        saves += 1
      }
    })
    expect(migrated.visibleTaskProviders).toContain('cnb')
    expect(saves).toBe(1)

    const afterOptOut = migrateLoadedTaskProviderSettings({
      visibleTaskProviders: ['github'],
      defaultTaskSource: 'github',
      jiraDefaulted: true,
      giteaDefaulted: true,
      giteeDefaulted: true,
      cnbDefaulted: true,
      markNeedsSave: () => {
        saves += 1
      }
    })
    expect(afterOptOut.visibleTaskProviders).not.toContain('cnb')
    expect(saves).toBe(1)
  })
})
