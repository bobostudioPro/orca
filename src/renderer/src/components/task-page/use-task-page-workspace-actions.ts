/* eslint-disable max-lines -- Why: every provider's workspace-composer wiring shares one attachment lookup and modal-open contract. */
import type { TaskPageSearchActionsModel } from './use-task-page-search-actions'
import { useCallback } from 'react'
import type { GitHubWorkItem } from '../../../../shared/github/work-items/work-item-types'
import type { GitLabWorkItem } from '../../../../shared/gitlab/gitlab-types'
import type { GiteaWorkItem } from '../../../../shared/gitea/gitea-types'
import type { GiteeWorkItem } from '../../../../shared/gitee/gitee-types'
import type { CnbWorkItem } from '../../../../shared/cnb/cnb-types'
import type { LinkedWorkItemSummary } from '@/lib/workspace/creation/new-workspace'
import { useAppStore } from '@/store'
import { getWorkItemRepo } from '@/lib/work-items/work-item-repo-row'
import { findGithubWorkItemWorkspaceAttachment } from '@/lib/work-items/github/github-work-item-workspace-attachment'
import { findGiteaWorkItemWorkspaceAttachment } from '@/lib/work-items/gitea/gitea-work-item-workspace-attachment'
import { findGiteeWorkItemWorkspaceAttachment } from '@/lib/work-items/gitee/gitee-work-item-workspace-attachment'
import { findCnbWorkItemWorkspaceAttachment } from '@/lib/work-items/cnb/cnb-work-item-workspace-attachment'
import { activateAndRevealWorktree } from '@/lib/workspace/activation/worktree-activation'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import {
  getGitHubWorkItemWorkspaceSeed,
  getGitLabWorkItemWorkspaceSeed,
  getGiteaWorkItemWorkspaceSeed,
  getGiteeWorkItemWorkspaceSeed,
  getCnbWorkItemWorkspaceSeed
} from './task-page-source-context'
import { getTaskPageRepoSourceContext } from '../../lib/work-items/task-repo-source-context'
type TaskPageWorkspaceActionsInput = Pick<TaskPageSearchActionsModel, 'repos' | 'openModal'>

export function useTaskPageWorkspaceActions<Model extends TaskPageWorkspaceActionsInput>(
  model: Model
) {
  const { repos, openModal } = model
  const openComposerForItem = useCallback(
    (item: GitHubWorkItem): void => {
      const linkedWorkItem: LinkedWorkItemSummary = {
        provider: 'github',
        type: item.type,
        number: item.number,
        title: item.title,
        url: item.url,
        ...(item.repoId
          ? {
              repoId: item.repoId
            }
          : {})
      }
      openModal('new-workspace-composer', {
        linkedWorkItem,
        initialGitHubWorkItem: item,
        taskSourceContext: getTaskPageRepoSourceContext(getWorkItemRepo(repos, item), 'github'),
        prefilledName: getGitHubWorkItemWorkspaceSeed(item),
        initialRepoId: item.repoId,
        enableIssueAutomation: item.type === 'issue',
        telemetrySource: 'sidebar'
      })
    },
    [openModal, repos]
  )
  const handleUseWorkItem = useCallback(
    (item: GitHubWorkItem): void => {
      useAppStore.getState().recordFeatureInteraction('github-tasks')
      openComposerForItem(item)
    },
    [openComposerForItem]
  )
  const handleOpenOrUseGitHubWorkItem = useCallback(
    (item: GitHubWorkItem): void => {
      const currentAttached = findGithubWorkItemWorkspaceAttachment(
        useAppStore.getState().allWorktrees(),
        item.repoId,
        item.type,
        item.number,
        item.url
      )
      if (!currentAttached) {
        handleUseWorkItem(item)
        return
      }
      const result = activateAndRevealWorktree(currentAttached.id, {
        navigationIntent: 'user-open'
      })
      if (result === false) {
        toast.error(
          item.type === 'pr'
            ? translate(
                'auto.components.TaskPage.534a9c6017',
                'Unable to open the workspace attached to this pull request.'
              )
            : translate(
                'auto.components.TaskPage.585dba2989',
                'Unable to open the workspace attached to this issue.'
              )
        )
        return
      }
      useAppStore.getState().recordFeatureInteraction('github-tasks')
    },
    [handleUseWorkItem]
  )
  const openComposerForGitLabItem = useCallback(
    (item: GitLabWorkItem): void => {
      const linkedWorkItem: LinkedWorkItemSummary = {
        provider: 'gitlab',
        type: item.type,
        number: item.number,
        title: item.title,
        url: item.url,
        ...(item.repoId
          ? {
              repoId: item.repoId
            }
          : {})
      }
      openModal('new-workspace-composer', {
        linkedWorkItem,
        taskSourceContext: getTaskPageRepoSourceContext(
          getWorkItemRepo(repos, item),
          'gitlab',
          item.projectRef
        ),
        prefilledName: getGitLabWorkItemWorkspaceSeed(item),
        initialRepoId: item.repoId,
        telemetrySource: 'sidebar'
      })
    },
    [openModal, repos]
  )
  const handleUseGitLabItem = useCallback(
    (item: GitLabWorkItem): void => {
      useAppStore.getState().recordFeatureInteraction('gitlab-tasks')
      openComposerForGitLabItem(item)
    },
    [openComposerForGitLabItem]
  )
  const openComposerForGiteaItem = useCallback(
    (item: GiteaWorkItem): void => {
      const linkedWorkItem: LinkedWorkItemSummary = {
        provider: 'gitea',
        type: item.type,
        number: item.number,
        title: item.title,
        url: item.url,
        ...(item.repoId ? { repoId: item.repoId } : {})
      }
      openModal('new-workspace-composer', {
        linkedWorkItem,
        taskSourceContext: getTaskPageRepoSourceContext(
          item.repoId
            ? getWorkItemRepo(repos, { repoId: item.repoId, repoHostId: item.repoHostId })
            : undefined,
          'gitea'
        ),
        prefilledName: getGiteaWorkItemWorkspaceSeed(item),
        initialRepoId: item.repoId,
        ...(item.headRef ? { initialBaseBranch: item.headRef } : {}),
        telemetrySource: 'sidebar'
      })
    },
    [openModal, repos]
  )
  const handleUseGiteaItem = useCallback(
    (item: GiteaWorkItem): void => {
      openComposerForGiteaItem(item)
    },
    [openComposerForGiteaItem]
  )
  const handleOpenOrUseGiteaItem = useCallback(
    (item: GiteaWorkItem): void => {
      const currentAttached = findGiteaWorkItemWorkspaceAttachment(
        useAppStore.getState().allWorktrees(),
        item.repoId,
        item.type,
        item.number,
        item.url,
        item.headRef
      )
      if (!currentAttached) {
        handleUseGiteaItem(item)
        return
      }
      const result = activateAndRevealWorktree(currentAttached.id, {
        navigationIntent: 'user-open'
      })
      if (result === false) {
        toast.error(
          item.type === 'pr'
            ? translate(
                'auto.components.TaskPage.534a9c6017',
                'Unable to open the workspace attached to this pull request.'
              )
            : translate(
                'auto.components.TaskPage.585dba2989',
                'Unable to open the workspace attached to this issue.'
              )
        )
      }
    },
    [handleUseGiteaItem]
  )
  const openComposerForGiteeItem = useCallback(
    (item: GiteeWorkItem): void => {
      const linkedWorkItem: LinkedWorkItemSummary = {
        provider: 'gitee',
        type: item.type,
        number: Number(item.number) || 0,
        ...(typeof item.number === 'string' ? { identifier: item.number } : {}),
        title: item.title,
        url: item.url,
        ...(item.repoId ? { repoId: item.repoId } : {})
      }
      openModal('new-workspace-composer', {
        linkedWorkItem,
        taskSourceContext: getTaskPageRepoSourceContext(
          item.repoId
            ? getWorkItemRepo(repos, { repoId: item.repoId, repoHostId: item.repoHostId })
            : undefined,
          'gitee'
        ),
        prefilledName: getGiteeWorkItemWorkspaceSeed(item),
        initialRepoId: item.repoId,
        ...(item.type === 'pr' && item.headRef ? { initialBaseBranch: item.headRef } : {}),
        telemetrySource: 'sidebar'
      })
    },
    [openModal, repos]
  )
  const handleUseGiteeItem = useCallback(
    (item: GiteeWorkItem): void => {
      openComposerForGiteeItem(item)
    },
    [openComposerForGiteeItem]
  )
  const handleOpenOrUseGiteeItem = useCallback(
    (item: GiteeWorkItem): void => {
      const currentAttached = findGiteeWorkItemWorkspaceAttachment(
        useAppStore.getState().allWorktrees(),
        item.repoId,
        item.type,
        item.number,
        item.url,
        item.type === 'pr' ? item.headRef : undefined
      )
      if (!currentAttached) {
        handleUseGiteeItem(item)
        return
      }
      const result = activateAndRevealWorktree(currentAttached.id, {
        navigationIntent: 'user-open'
      })
      if (result === false) {
        toast.error(
          item.type === 'pr'
            ? translate(
                'auto.components.TaskPage.534a9c6017',
                'Unable to open the workspace attached to this pull request.'
              )
            : translate(
                'auto.components.TaskPage.585dba2989',
                'Unable to open the workspace attached to this issue.'
              )
        )
      }
    },
    [handleUseGiteeItem]
  )
  const openComposerForCnbItem = useCallback(
    (item: CnbWorkItem): void => {
      const linkedWorkItem: LinkedWorkItemSummary = {
        provider: 'cnb',
        type: item.type,
        number: item.number,
        title: item.title,
        url: item.url,
        ...(item.repoId ? { repoId: item.repoId } : {})
      }
      openModal('new-workspace-composer', {
        linkedWorkItem,
        taskSourceContext: getTaskPageRepoSourceContext(
          item.repoId
            ? getWorkItemRepo(repos, { repoId: item.repoId, repoHostId: item.repoHostId })
            : undefined,
          'cnb'
        ),
        prefilledName: getCnbWorkItemWorkspaceSeed(item),
        initialRepoId: item.repoId,
        ...(item.headRef ? { initialBaseBranch: item.headRef } : {}),
        telemetrySource: 'sidebar'
      })
    },
    [openModal, repos]
  )
  const handleUseCnbItem = useCallback(
    (item: CnbWorkItem): void => {
      openComposerForCnbItem(item)
    },
    [openComposerForCnbItem]
  )
  const handleOpenOrUseCnbItem = useCallback(
    (item: CnbWorkItem): void => {
      const currentAttached = findCnbWorkItemWorkspaceAttachment(
        useAppStore.getState().allWorktrees(),
        item.repoId,
        item.type,
        item.number,
        item.url,
        item.headRef
      )
      if (!currentAttached) {
        handleUseCnbItem(item)
        return
      }
      const result = activateAndRevealWorktree(currentAttached.id, {
        navigationIntent: 'user-open'
      })
      if (result === false) {
        toast.error(
          item.type === 'pr'
            ? translate(
                'auto.components.TaskPage.534a9c6017',
                'Unable to open the workspace attached to this pull request.'
              )
            : translate(
                'auto.components.TaskPage.585dba2989',
                'Unable to open the workspace attached to this issue.'
              )
        )
      }
    },
    [handleUseCnbItem]
  )
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: every added field is assigned below before the model is returned.
  const nextModel = model as typeof model & {
    openComposerForItem: typeof openComposerForItem
    handleUseWorkItem: typeof handleUseWorkItem
    handleOpenOrUseGitHubWorkItem: typeof handleOpenOrUseGitHubWorkItem
    openComposerForGitLabItem: typeof openComposerForGitLabItem
    handleUseGitLabItem: typeof handleUseGitLabItem
    openComposerForGiteaItem: typeof openComposerForGiteaItem
    handleUseGiteaItem: typeof handleUseGiteaItem
    handleOpenOrUseGiteaItem: typeof handleOpenOrUseGiteaItem
    openComposerForGiteeItem: typeof openComposerForGiteeItem
    handleUseGiteeItem: typeof handleUseGiteeItem
    handleOpenOrUseGiteeItem: typeof handleOpenOrUseGiteeItem
    openComposerForCnbItem: typeof openComposerForCnbItem
    handleUseCnbItem: typeof handleUseCnbItem
    handleOpenOrUseCnbItem: typeof handleOpenOrUseCnbItem
  }
  nextModel.openComposerForItem = openComposerForItem
  nextModel.handleUseWorkItem = handleUseWorkItem
  nextModel.handleOpenOrUseGitHubWorkItem = handleOpenOrUseGitHubWorkItem
  nextModel.openComposerForGitLabItem = openComposerForGitLabItem
  nextModel.handleUseGitLabItem = handleUseGitLabItem
  Object.assign(nextModel, {
    openComposerForGiteaItem,
    handleUseGiteaItem,
    handleOpenOrUseGiteaItem,
    openComposerForGiteeItem,
    handleUseGiteeItem,
    handleOpenOrUseGiteeItem,
    openComposerForCnbItem,
    handleUseCnbItem,
    handleOpenOrUseCnbItem
  })
  return nextModel
}
export type TaskPageWorkspaceActionsModel = ReturnType<
  typeof useTaskPageWorkspaceActions<TaskPageSearchActionsModel>
>
