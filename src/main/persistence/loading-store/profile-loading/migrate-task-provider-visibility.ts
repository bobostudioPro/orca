import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import {
  normalizeTaskProviderSettings,
  type TaskProvider
} from '../../../../shared/work-items/task-providers'

type TaskProviderSettings = Pick<GlobalSettings, 'defaultTaskSource' | 'visibleTaskProviders'>

/** One-shot visibility migration: a provider added after a profile was created starts visible. */
export function migrateVisibleTaskProvider(
  settings: TaskProviderSettings,
  provider: TaskProvider,
  alreadyDefaulted: boolean
): { settings: TaskProviderSettings; needsSave: boolean } {
  if (alreadyDefaulted) {
    return { settings, needsSave: false }
  }
  return {
    settings: normalizeTaskProviderSettings({
      visibleTaskProviders: settings.visibleTaskProviders.includes(provider)
        ? settings.visibleTaskProviders
        : [...settings.visibleTaskProviders, provider],
      defaultTaskSource: settings.defaultTaskSource
    }),
    needsSave: true
  }
}

/** Normalizes stored task providers and applies every one-shot visibility migration in order. */
export function migrateLoadedTaskProviderSettings(args: {
  visibleTaskProviders: unknown
  defaultTaskSource: unknown
  jiraDefaulted: boolean
  giteaDefaulted: boolean
  giteeDefaulted: boolean
  cnbDefaulted: boolean
  markNeedsSave: () => void
}): TaskProviderSettings {
  const raw = normalizeTaskProviderSettings({
    visibleTaskProviders: args.visibleTaskProviders,
    defaultTaskSource: args.defaultTaskSource
  })
  const jira = migrateVisibleTaskProvider(raw, 'jira', args.jiraDefaulted)
  if (jira.needsSave) {
    args.markNeedsSave()
  }
  const gitea = migrateVisibleTaskProvider(jira.settings, 'gitea', args.giteaDefaulted)
  if (gitea.needsSave) {
    args.markNeedsSave()
  }
  const cnb = migrateVisibleTaskProvider(gitea.settings, 'cnb', args.cnbDefaulted)
  if (cnb.needsSave) {
    args.markNeedsSave()
  }
  const gitee = migrateVisibleTaskProvider(cnb.settings, 'gitee', args.giteeDefaulted)
  if (gitee.needsSave) {
    args.markNeedsSave()
  }
  return gitee.settings
}
