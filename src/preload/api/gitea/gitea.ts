import { ipcRenderer } from 'electron'
import type {
  GiteaConnectArgs,
  GiteaConnectResult,
  GiteaConnectionStatus
} from '../../../shared/gitea/gitea-credentials'
import type {
  GiteaCommentResult,
  GiteaMutationResult,
  GiteaPRCheckSummary,
  GiteaPRFile,
  GiteaTaskListResult,
  GiteaTaskState,
  GiteaWorkItemDetails
} from '../../../shared/gitea/gitea-types'

type GiteaRepoSelectorArgs = {
  repoPath: string
  repoId?: string | null
  sourceContext?: unknown
  repoOwnerExecutionHostId?: string
}

export const giteaApi = {
  workItemDetails: (
    args: GiteaRepoSelectorArgs & {
      prNumber: number
      headSha?: string | null
      background?: boolean
      type?: 'pr' | 'issue'
    }
  ): Promise<GiteaWorkItemDetails> => ipcRenderer.invoke('gitea:workItemDetails', args),

  listPRs: (
    args: GiteaRepoSelectorArgs & {
      state?: GiteaTaskState
      page?: number
      limit?: number
    }
  ): Promise<GiteaTaskListResult> => ipcRenderer.invoke('gitea:listPRs', args),

  listIssues: (
    args: GiteaRepoSelectorArgs & {
      state?: GiteaTaskState
      page?: number
      limit?: number
    }
  ): Promise<GiteaTaskListResult> => ipcRenderer.invoke('gitea:listIssues', args),

  prChecks: (
    args: GiteaRepoSelectorArgs & {
      items: { number: number; headSha?: string | null }[]
    }
  ): Promise<GiteaPRCheckSummary[]> => ipcRenderer.invoke('gitea:prChecks', args),

  prFiles: (args: GiteaRepoSelectorArgs & { prNumber: number }): Promise<GiteaPRFile[]> =>
    ipcRenderer.invoke('gitea:prFiles', args),

  mergePR: (
    args: GiteaRepoSelectorArgs & {
      prNumber: number
      method?: 'merge' | 'squash' | 'rebase'
    }
  ): Promise<GiteaMutationResult> => ipcRenderer.invoke('gitea:mergePR', args),

  updatePR: (
    args: GiteaRepoSelectorArgs & {
      prNumber: number
      updates: unknown
    }
  ): Promise<GiteaMutationResult> => ipcRenderer.invoke('gitea:updatePR', args),

  addPRComment: (
    args: GiteaRepoSelectorArgs & { prNumber: number; body: string }
  ): Promise<GiteaCommentResult> => ipcRenderer.invoke('gitea:addPRComment', args),

  connect: (args: GiteaConnectArgs): Promise<GiteaConnectResult> =>
    ipcRenderer.invoke('gitea:connect', args),

  disconnect: (): Promise<void> => ipcRenderer.invoke('gitea:disconnect'),

  status: (): Promise<GiteaConnectionStatus> => ipcRenderer.invoke('gitea:status')
}

export type GiteaApi = typeof giteaApi
