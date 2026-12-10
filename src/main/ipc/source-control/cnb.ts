import { ipcMain } from 'electron'
import type { IpcHandleRegistrar } from '../lazy-ipc-handle-group'
import type { Store } from '../../persistence/loading-store/store'
import {
  type GitLabRepoSelectorArgs,
  assertRegisteredRepo,
  hostedReviewOptionArgs,
  repoConnectionId
} from './gitlab-repo-access'
import { connectCnb, disconnectCnb, getCnbConnectionStatus } from '../../cnb/credential-connection'
import {
  addCnbPullRequestComment,
  mergeCnbPullRequest,
  updateCnbPullRequest
} from '../../cnb/reviews'
import { getCnbPullRequestFiles, getCnbWorkItemDetails } from '../../cnb/work-item-details'
import { getCnbPRCheckSummaries, listCnbIssues, listCnbPullRequests } from '../../cnb/task-list'
import { _resetPreflightCache } from '../../preflight/agent-detection'
import type {
  CnbConnectArgs,
  CnbConnectResult,
  CnbConnectionStatus
} from '../../../shared/cnb/cnb-credentials'
import type {
  CnbCommentResult,
  CnbMutationResult,
  CnbPullRequestUpdate
} from '../../../shared/cnb/cnb-types'

type CnbRepoArgs = GitLabRepoSelectorArgs & { prNumber: number }
type CnbTaskListArgs = GitLabRepoSelectorArgs & {
  state?: 'open' | 'closed' | 'all'
  page?: number
  limit?: number
}

function normalizeTaskState(value: unknown): 'open' | 'closed' | 'all' {
  return value === 'closed' || value === 'all' ? value : 'open'
}

function positiveNumberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : fallback
}

function positiveNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error('Invalid pull request number')
  }
  return value
}

export function registerCnbHandlers(store: Store, ipc: IpcHandleRegistrar = ipcMain): void {
  ipc.handle(
    'cnb:workItemDetails',
    async (_event, args: CnbRepoArgs & { type?: 'pr' | 'issue' }) => {
      const repo = assertRegisteredRepo(args, store)
      return getCnbWorkItemDetails({
        repoPath: repo.path,
        prNumber: positiveNumber(args.prNumber),
        type: args.type === 'issue' ? 'issue' : 'pr',
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle('cnb:prFiles', async (_event, args: CnbRepoArgs) => {
    const repo = assertRegisteredRepo(args, store)
    return getCnbPullRequestFiles({
      repoPath: repo.path,
      prNumber: positiveNumber(args.prNumber),
      connectionId: repoConnectionId(repo),
      options: hostedReviewOptionArgs(store, repo)[0]
    })
  })

  ipc.handle(
    'cnb:mergePR',
    async (
      _event,
      args: CnbRepoArgs & { method?: 'merge' | 'squash' | 'rebase' }
    ): Promise<CnbMutationResult> => {
      const repo = assertRegisteredRepo(args, store)
      return mergeCnbPullRequest({
        repoPath: repo.path,
        prNumber: positiveNumber(args.prNumber),
        method: args.method,
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle(
    'cnb:updatePR',
    async (
      _event,
      args: CnbRepoArgs & { updates: CnbPullRequestUpdate }
    ): Promise<CnbMutationResult> => {
      const repo = assertRegisteredRepo(args, store)
      return updateCnbPullRequest({
        repoPath: repo.path,
        prNumber: positiveNumber(args.prNumber),
        updates: args.updates ?? {},
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle(
    'cnb:addPRComment',
    async (_event, args: CnbRepoArgs & { body: string }): Promise<CnbCommentResult> => {
      const repo = assertRegisteredRepo(args, store)
      return addCnbPullRequestComment({
        repoPath: repo.path,
        prNumber: positiveNumber(args.prNumber),
        body: typeof args.body === 'string' ? args.body : '',
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle('cnb:listPRs', async (_event, args: CnbTaskListArgs) => {
    const repo = assertRegisteredRepo(args, store)
    return listCnbPullRequests({
      repoPath: repo.path,
      state: normalizeTaskState(args.state),
      page: positiveNumberOr(args.page, 1),
      limit: positiveNumberOr(args.limit, 50),
      connectionId: repoConnectionId(repo),
      options: hostedReviewOptionArgs(store, repo)[0]
    })
  })

  ipc.handle('cnb:listIssues', async (_event, args: CnbTaskListArgs) => {
    const repo = assertRegisteredRepo(args, store)
    return listCnbIssues({
      repoPath: repo.path,
      state: normalizeTaskState(args.state),
      page: positiveNumberOr(args.page, 1),
      limit: positiveNumberOr(args.limit, 50),
      connectionId: repoConnectionId(repo),
      options: hostedReviewOptionArgs(store, repo)[0]
    })
  })

  ipc.handle('cnb:prChecks', async (_event) => getCnbPRCheckSummaries())

  ipc.handle('cnb:connect', async (_event, args: CnbConnectArgs): Promise<CnbConnectResult> => {
    const result = await connectCnb(args)
    if (result.ok) {
      _resetPreflightCache()
    }
    return result
  })

  ipc.handle('cnb:disconnect', async (): Promise<void> => {
    await disconnectCnb()
    _resetPreflightCache()
  })

  ipc.handle('cnb:status', async (): Promise<CnbConnectionStatus> => getCnbConnectionStatus())
}
