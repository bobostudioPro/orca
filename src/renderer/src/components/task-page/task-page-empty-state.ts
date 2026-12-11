import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'

export type RepoBackedTaskEmptyStateProvider = 'github' | 'gitlab' | 'gitea' | 'gitee' | 'cnb'

export type RepoBackedTaskEmptyState = {
  title: string
  description: string
}

export function getRepoBackedTaskEmptyState(
  args: {
    provider: RepoBackedTaskEmptyStateProvider
    selectedRepoCount: number
    gitlabView?: 'issues' | 'mrs' | 'todos'
    giteaView?: 'prs' | 'issues'
    giteeView?: 'prs' | 'issues'
    cnbView?: 'prs' | 'issues'
  },
  t: Translate = translate
): RepoBackedTaskEmptyState {
  if (args.selectedRepoCount === 0) {
    return {
      title: t(
        'auto.components.taskPageEmptyState.noProjectSourcesTitle',
        'No project sources selected'
      ),
      description: t(
        'auto.components.taskPageEmptyState.noProjectSourcesDescription',
        'Select at least one project source so Orca knows which host/account to fetch tasks from.'
      )
    }
  }
  if (args.provider === 'github') {
    return {
      title: t(
        'auto.components.taskPageEmptyState.noMatchingGitHubWorkTitle',
        'No matching GitHub work'
      ),
      description: t(
        'auto.components.taskPageEmptyState.changeQueryDescription',
        'Change the query or clear it.'
      )
    }
  }
  if (args.provider === 'cnb') {
    return args.cnbView === 'issues'
      ? {
          title: t('auto.components.taskPageEmptyState.noCnbIssuesTitle', 'No CNB issues'),
          description: t(
            'auto.components.taskPageEmptyState.noCnbIssuesDescription',
            'No CNB issues match this filter.'
          )
        }
      : {
          title: t('auto.components.taskPageEmptyState.noCnbPrsTitle', 'No CNB pull requests'),
          description: t(
            'auto.components.taskPageEmptyState.noCnbPrsDescription',
            'No CNB pull requests match this filter.'
          )
        }
  }
  if (args.provider === 'gitee') {
    return args.giteeView === 'issues'
      ? {
          title: t('auto.components.taskPageEmptyState.noGiteeIssuesTitle', 'No Gitee issues'),
          description: t(
            'auto.components.taskPageEmptyState.noGiteeIssuesDescription',
            'No Gitee issues match this filter.'
          )
        }
      : {
          title: t('auto.components.taskPageEmptyState.noGiteePrsTitle', 'No Gitee pull requests'),
          description: t(
            'auto.components.taskPageEmptyState.noGiteePrsDescription',
            'No Gitee pull requests match this filter.'
          )
        }
  }
  if (args.provider === 'gitea') {
    return args.giteaView === 'issues'
      ? {
          title: t(
            'auto.components.taskPageEmptyState.noGiteaIssuesTitle',
            'No Gitea / Forgejo issues'
          ),
          description: t(
            'auto.components.taskPageEmptyState.noGiteaIssuesDescription',
            'No Gitea / Forgejo issues match this filter.'
          )
        }
      : {
          title: t(
            'auto.components.taskPageEmptyState.noGiteaPrsTitle',
            'No Gitea / Forgejo pull requests'
          ),
          description: t(
            'auto.components.taskPageEmptyState.noGiteaPrsDescription',
            'No Gitea / Forgejo pull requests match this filter.'
          )
        }
  }
  switch (args.gitlabView) {
    case 'issues':
      return {
        title: t('auto.components.taskPageEmptyState.noGitLabIssuesTitle', 'No GitLab issues'),
        description: t(
          'auto.components.taskPageEmptyState.noGitLabIssuesDescription',
          'No GitLab issues match this filter.'
        )
      }
    case 'mrs':
      return {
        title: t('auto.components.taskPageEmptyState.noGitLabMrsTitle', 'No GitLab merge requests'),
        description: t(
          'auto.components.taskPageEmptyState.noGitLabMrsDescription',
          'No GitLab MRs match this filter.'
        )
      }
    case 'todos':
    case undefined:
      return {
        title: t('auto.components.taskPageEmptyState.noGitLabWorkTitle', 'No GitLab work'),
        description: t(
          'auto.components.taskPageEmptyState.noGitLabWorkDescription',
          'No GitLab work matches this filter.'
        )
      }
  }
}
