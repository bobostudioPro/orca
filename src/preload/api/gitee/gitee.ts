import { ipcRenderer } from 'electron'
import type {
  GiteeConnectArgs,
  GiteeConnectResult,
  GiteeConnectionStatus
} from '../../../shared/gitee/gitee-credentials'
import type {
  GiteeCommentResult,
  GiteeMutationResult,
  GiteePRCheckSummary,
  GiteePRFile,
  GiteePullRequestUpdate,
  GiteeTaskListResult,
  GiteeWorkItemDetails,
  GiteeWorkItemNumber
} from '../../../shared/gitee/gitee-types'
import type { PRCheckDetail, PRCheckRunDetails } from '../../../shared/github/checks/check-types'

type GiteeRepoSelectorArgs = {
  repoPath: string
  repoId?: string | null
  sourceContext?: unknown
  repoOwnerExecutionHostId?: string
}

type GiteeWorkItemSelectorArgs = GiteeRepoSelectorArgs & {
  workItemNumber: GiteeWorkItemNumber
}

export const giteeApi = {
  workItemDetails: (
    args: GiteeWorkItemSelectorArgs & {
      headSha?: string | null
      background?: boolean
      type?: 'pr' | 'issue'
    }
  ): Promise<GiteeWorkItemDetails> => ipcRenderer.invoke('gitee:workItemDetails', args),

  listPRs: (
    args: GiteeRepoSelectorArgs & {
      state?: 'open' | 'closed' | 'merged' | 'all'
      page?: number
      limit?: number
    }
  ): Promise<GiteeTaskListResult> => ipcRenderer.invoke('gitee:listPRs', args),

  listIssues: (
    args: GiteeRepoSelectorArgs & {
      state?: 'open' | 'closed' | 'all'
      page?: number
      limit?: number
    }
  ): Promise<GiteeTaskListResult> => ipcRenderer.invoke('gitee:listIssues', args),

  prChecks: (
    args: GiteeRepoSelectorArgs & {
      items: { number: number; headSha?: string | null }[]
    }
  ): Promise<GiteePRCheckSummary[]> => ipcRenderer.invoke('gitee:prChecks', args),

  prFiles: (args: GiteeRepoSelectorArgs & { prNumber: number }): Promise<GiteePRFile[]> =>
    ipcRenderer.invoke('gitee:prFiles', args),

  checkRunDetails: (
    args: GiteeRepoSelectorArgs & { check: PRCheckDetail }
  ): Promise<PRCheckRunDetails | null> => ipcRenderer.invoke('gitee:checkRunDetails', args),

  mergePR: (
    args: GiteeRepoSelectorArgs & {
      prNumber: number
      method?: 'merge' | 'squash' | 'rebase'
    }
  ): Promise<GiteeMutationResult> => ipcRenderer.invoke('gitee:mergePR', args),

  updatePR: (
    args: GiteeWorkItemSelectorArgs & { updates: GiteePullRequestUpdate }
  ): Promise<GiteeMutationResult> => ipcRenderer.invoke('gitee:updatePR', args),

  addPRComment: (
    args: GiteeWorkItemSelectorArgs & { body: string; target?: 'issue' }
  ): Promise<GiteeCommentResult> => ipcRenderer.invoke('gitee:addPRComment', args),

  connect: (args: GiteeConnectArgs): Promise<GiteeConnectResult> =>
    ipcRenderer.invoke('gitee:connect', args),

  disconnect: (): Promise<void> => ipcRenderer.invoke('gitee:disconnect'),

  status: (): Promise<GiteeConnectionStatus> => ipcRenderer.invoke('gitee:status')
}

export type GiteeApi = typeof giteeApi
