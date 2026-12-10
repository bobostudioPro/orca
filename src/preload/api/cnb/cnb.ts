import { ipcRenderer } from 'electron'
import type {
  CnbConnectArgs,
  CnbConnectResult,
  CnbConnectionStatus
} from '../../../shared/cnb/cnb-credentials'
import type {
  CnbCommentResult,
  CnbMutationResult,
  CnbPRCheckSummary,
  CnbPRFile,
  CnbPullRequestUpdate,
  CnbTaskListResult,
  CnbTaskState,
  CnbWorkItemDetails
} from '../../../shared/cnb/cnb-types'

type CnbRepoSelectorArgs = {
  repoPath: string
  repoId?: string | null
  sourceContext?: unknown
  repoOwnerExecutionHostId?: string
}

export const cnbApi = {
  workItemDetails: (
    args: CnbRepoSelectorArgs & { prNumber: number; type?: 'pr' | 'issue' }
  ): Promise<CnbWorkItemDetails> => ipcRenderer.invoke('cnb:workItemDetails', args),
  listPRs: (
    args: CnbRepoSelectorArgs & { state?: CnbTaskState; page?: number; limit?: number }
  ): Promise<CnbTaskListResult> => ipcRenderer.invoke('cnb:listPRs', args),
  listIssues: (
    args: CnbRepoSelectorArgs & { state?: CnbTaskState; page?: number; limit?: number }
  ): Promise<CnbTaskListResult> => ipcRenderer.invoke('cnb:listIssues', args),
  prChecks: (
    args: CnbRepoSelectorArgs & { items: { number: number; headSha?: string | null }[] }
  ): Promise<CnbPRCheckSummary[]> => ipcRenderer.invoke('cnb:prChecks', args),
  prFiles: (args: CnbRepoSelectorArgs & { prNumber: number }): Promise<CnbPRFile[]> =>
    ipcRenderer.invoke('cnb:prFiles', args),
  mergePR: (
    args: CnbRepoSelectorArgs & { prNumber: number; method?: 'merge' | 'squash' | 'rebase' }
  ): Promise<CnbMutationResult> => ipcRenderer.invoke('cnb:mergePR', args),
  updatePR: (
    args: CnbRepoSelectorArgs & { prNumber: number; updates: CnbPullRequestUpdate }
  ): Promise<CnbMutationResult> => ipcRenderer.invoke('cnb:updatePR', args),
  addPRComment: (
    args: CnbRepoSelectorArgs & { prNumber: number; body: string }
  ): Promise<CnbCommentResult> => ipcRenderer.invoke('cnb:addPRComment', args),
  connect: (args: CnbConnectArgs): Promise<CnbConnectResult> =>
    ipcRenderer.invoke('cnb:connect', args),
  disconnect: (): Promise<void> => ipcRenderer.invoke('cnb:disconnect'),
  status: (): Promise<CnbConnectionStatus> => ipcRenderer.invoke('cnb:status')
}

export type CnbApi = typeof cnbApi
