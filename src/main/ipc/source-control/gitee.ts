import { ipcMain } from 'electron'
import type { IpcHandleRegistrar } from '../lazy-ipc-handle-group'
import type { Store } from '../../persistence/loading-store/store'
import {
  type GitLabRepoSelectorArgs,
  assertRegisteredRepo,
  hostedReviewOptionArgs,
  repoConnectionId
} from './gitlab-repo-access'
import {
  connectGitee,
  disconnectGitee,
  getGiteeConnectionStatus
} from '../../gitee/credential-connection'
import {
  addGiteePullRequestComment,
  getGiteeWorkItemDetails,
  mergeGiteePullRequest,
  updateGiteePullRequest,
  type GiteePullRequestUpdate
} from '../../gitee/reviews'
import { getGiteePullRequestFiles } from '../../gitee/work-item-details'
import { getGiteeCheckRunDetails } from '../../gitee/checks'
import { getGiteeRepoRef } from '../../gitee/repository-ref'
import {
  getGiteePRCheckSummaries,
  listGiteeIssues,
  listGiteePullRequests
} from '../../gitee/task-list'
import { _resetPreflightCache } from '../../preflight/agent-detection'
import type {
  GiteeConnectArgs,
  GiteeConnectResult,
  GiteeConnectionStatus
} from '../../../shared/gitee/gitee-credentials'
import type {
  GiteeCommentResult,
  GiteeMutationResult,
  GiteeWorkItemNumber
} from '../../../shared/gitee/gitee-types'
import type { PRCheckDetail } from '../../../shared/github/checks/check-types'

type GiteeRepoArgs = GitLabRepoSelectorArgs

type GiteeWorkItemArgs = GiteeRepoArgs & { workItemNumber: GiteeWorkItemNumber }

type GiteeTaskListArgs = GiteeRepoArgs & {
  state?: 'open' | 'closed' | 'merged' | 'all'
  page?: number
  limit?: number
}

function normalizeTaskState(value: unknown): 'open' | 'closed' | 'merged' | 'all' {
  return value === 'closed' || value === 'merged' || value === 'all' ? value : 'open'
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

function workItemNumber(value: unknown): GiteeWorkItemNumber {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return value
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim()
  }
  throw new Error('Invalid work item number')
}

export function registerGiteeHandlers(store: Store, ipc: IpcHandleRegistrar = ipcMain): void {
  ipc.handle(
    'gitee:workItemDetails',
    async (
      _event,
      args: GiteeWorkItemArgs & {
        headSha?: string | null
        background?: boolean
        type?: 'pr' | 'issue'
      }
    ) => {
      const repo = assertRegisteredRepo(args, store)
      return getGiteeWorkItemDetails({
        repoPath: repo.path,
        prNumber: workItemNumber(args.workItemNumber),
        headSha: args.headSha,
        type: args.type === 'issue' ? 'issue' : 'pr',
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle('gitee:prFiles', async (_event, args: GiteeRepoArgs & { prNumber: number }) => {
    const repo = assertRegisteredRepo(args, store)
    return getGiteePullRequestFiles({
      repoPath: repo.path,
      prNumber: positiveNumber(args.prNumber),
      connectionId: repoConnectionId(repo),
      options: hostedReviewOptionArgs(store, repo)[0]
    })
  })

  ipc.handle(
    'gitee:checkRunDetails',
    async (_event, args: GiteeRepoArgs & { check: PRCheckDetail }) => {
      const repo = assertRegisteredRepo(args, store)
      const options = hostedReviewOptionArgs(store, repo)[0]
      const repoRef = await getGiteeRepoRef(
        repo.path,
        repoConnectionId(repo),
        options?.localGitExecOptions ?? {}
      )
      return repoRef ? getGiteeCheckRunDetails(repoRef, args.check) : null
    }
  )

  ipc.handle(
    'gitee:mergePR',
    async (
      _event,
      args: GiteeRepoArgs & { prNumber: number; method?: 'merge' | 'squash' | 'rebase' }
    ): Promise<GiteeMutationResult> => {
      const repo = assertRegisteredRepo(args, store)
      return mergeGiteePullRequest({
        repoPath: repo.path,
        prNumber: positiveNumber(args.prNumber),
        method: args.method,
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle(
    'gitee:updatePR',
    async (
      _event,
      args: GiteeWorkItemArgs & { updates: GiteePullRequestUpdate }
    ): Promise<GiteeMutationResult> => {
      const repo = assertRegisteredRepo(args, store)
      return updateGiteePullRequest({
        repoPath: repo.path,
        prNumber: workItemNumber(args.workItemNumber),
        updates: args.updates ?? {},
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle(
    'gitee:addPRComment',
    async (
      _event,
      args: GiteeWorkItemArgs & { body: string; target?: 'issue' }
    ): Promise<GiteeCommentResult> => {
      const repo = assertRegisteredRepo(args, store)
      return addGiteePullRequestComment({
        repoPath: repo.path,
        prNumber: workItemNumber(args.workItemNumber),
        body: typeof args.body === 'string' ? args.body : '',
        target: args.target,
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle('gitee:listPRs', async (_event, args: GiteeTaskListArgs) => {
    const repo = assertRegisteredRepo(args, store)
    return listGiteePullRequests({
      repoPath: repo.path,
      state: normalizeTaskState(args.state),
      page: positiveNumberOr(args.page, 1),
      limit: positiveNumberOr(args.limit, 50),
      connectionId: repoConnectionId(repo),
      options: hostedReviewOptionArgs(store, repo)[0]
    })
  })

  ipc.handle('gitee:listIssues', async (_event, args: GiteeTaskListArgs) => {
    const repo = assertRegisteredRepo(args, store)
    return listGiteeIssues({
      repoPath: repo.path,
      state: normalizeTaskState(args.state),
      page: positiveNumberOr(args.page, 1),
      limit: positiveNumberOr(args.limit, 50),
      connectionId: repoConnectionId(repo),
      options: hostedReviewOptionArgs(store, repo)[0]
    })
  })

  ipc.handle(
    'gitee:prChecks',
    async (
      _event,
      args: GiteeRepoArgs & {
        items: { number: number; headSha?: string | null }[]
      }
    ) => {
      const repo = assertRegisteredRepo(args, store)
      const items = Array.isArray(args.items)
        ? args.items.filter(
            (item) => typeof item?.number === 'number' && Number.isInteger(item.number)
          )
        : []
      return getGiteePRCheckSummaries({
        repoPath: repo.path,
        items,
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle(
    'gitee:connect',
    async (_event, args: GiteeConnectArgs): Promise<GiteeConnectResult> => {
      const result = await connectGitee(args)
      if (result.ok) {
        _resetPreflightCache()
      }
      return result
    }
  )

  ipc.handle('gitee:disconnect', async (): Promise<void> => {
    await disconnectGitee()
    _resetPreflightCache()
  })

  ipc.handle('gitee:status', async (): Promise<GiteeConnectionStatus> => {
    return getGiteeConnectionStatus()
  })
}
