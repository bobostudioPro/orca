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
  connectGitea,
  disconnectGitea,
  getGiteaConnectionStatus
} from '../../gitea/credential-connection'
import {
  addGiteaPullRequestComment,
  getGiteaWorkItemDetails,
  mergeGiteaPullRequest,
  updateGiteaPullRequest,
  type GiteaPullRequestUpdate
} from '../../gitea/reviews'
import { getGiteaPullRequestFiles } from '../../gitea/work-item-details'
import {
  getGiteaPRCheckSummaries,
  listGiteaIssues,
  listGiteaPullRequests
} from '../../gitea/task-list'
import { _resetPreflightCache } from '../../preflight/agent-detection'
import type {
  GiteaConnectArgs,
  GiteaConnectResult,
  GiteaConnectionStatus
} from '../../../shared/gitea/gitea-credentials'
import type { GiteaCommentResult, GiteaMutationResult } from '../../../shared/gitea/gitea-types'

type GiteaRepoArgs = GitLabRepoSelectorArgs & { prNumber: number }

type GiteaTaskListArgs = GitLabRepoSelectorArgs & {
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

export function registerGiteaHandlers(store: Store, ipc: IpcHandleRegistrar = ipcMain): void {
  ipc.handle(
    'gitea:workItemDetails',
    async (
      _event,
      args: GiteaRepoArgs & {
        headSha?: string | null
        background?: boolean
        type?: 'pr' | 'issue'
      }
    ) => {
      const repo = assertRegisteredRepo(args, store)
      return getGiteaWorkItemDetails({
        repoPath: repo.path,
        prNumber: positiveNumber(args.prNumber),
        headSha: args.headSha,
        type: args.type === 'issue' ? 'issue' : 'pr',
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle('gitea:prFiles', async (_event, args: GiteaRepoArgs) => {
    const repo = assertRegisteredRepo(args, store)
    return getGiteaPullRequestFiles({
      repoPath: repo.path,
      prNumber: positiveNumber(args.prNumber),
      connectionId: repoConnectionId(repo),
      options: hostedReviewOptionArgs(store, repo)[0]
    })
  })

  ipc.handle(
    'gitea:mergePR',
    async (
      _event,
      args: GiteaRepoArgs & { method?: 'merge' | 'squash' | 'rebase' }
    ): Promise<GiteaMutationResult> => {
      const repo = assertRegisteredRepo(args, store)
      return mergeGiteaPullRequest({
        repoPath: repo.path,
        prNumber: positiveNumber(args.prNumber),
        method: args.method,
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle(
    'gitea:updatePR',
    async (
      _event,
      args: GiteaRepoArgs & { updates: GiteaPullRequestUpdate }
    ): Promise<GiteaMutationResult> => {
      const repo = assertRegisteredRepo(args, store)
      return updateGiteaPullRequest({
        repoPath: repo.path,
        prNumber: positiveNumber(args.prNumber),
        updates: args.updates ?? {},
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle(
    'gitea:addPRComment',
    async (_event, args: GiteaRepoArgs & { body: string }): Promise<GiteaCommentResult> => {
      const repo = assertRegisteredRepo(args, store)
      return addGiteaPullRequestComment({
        repoPath: repo.path,
        prNumber: positiveNumber(args.prNumber),
        body: typeof args.body === 'string' ? args.body : '',
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle('gitea:listPRs', async (_event, args: GiteaTaskListArgs) => {
    const repo = assertRegisteredRepo(args, store)
    return listGiteaPullRequests({
      repoPath: repo.path,
      state: normalizeTaskState(args.state),
      page: positiveNumberOr(args.page, 1),
      limit: positiveNumberOr(args.limit, 50),
      connectionId: repoConnectionId(repo),
      options: hostedReviewOptionArgs(store, repo)[0]
    })
  })

  ipc.handle('gitea:listIssues', async (_event, args: GiteaTaskListArgs) => {
    const repo = assertRegisteredRepo(args, store)
    return listGiteaIssues({
      repoPath: repo.path,
      state: normalizeTaskState(args.state),
      page: positiveNumberOr(args.page, 1),
      limit: positiveNumberOr(args.limit, 50),
      connectionId: repoConnectionId(repo),
      options: hostedReviewOptionArgs(store, repo)[0]
    })
  })

  ipc.handle(
    'gitea:prChecks',
    async (
      _event,
      args: GitLabRepoSelectorArgs & {
        items: { number: number; headSha?: string | null }[]
      }
    ) => {
      const repo = assertRegisteredRepo(args, store)
      const items = Array.isArray(args.items)
        ? args.items.filter(
            (item) => typeof item?.number === 'number' && Number.isInteger(item.number)
          )
        : []
      return getGiteaPRCheckSummaries({
        repoPath: repo.path,
        items,
        connectionId: repoConnectionId(repo),
        options: hostedReviewOptionArgs(store, repo)[0]
      })
    }
  )

  ipc.handle(
    'gitea:connect',
    async (_event, args: GiteaConnectArgs): Promise<GiteaConnectResult> => {
      const result = await connectGitea(args)
      if (result.ok) {
        _resetPreflightCache()
      }
      return result
    }
  )

  ipc.handle('gitea:disconnect', async (): Promise<void> => {
    await disconnectGitea()
    _resetPreflightCache()
  })

  ipc.handle('gitea:status', async (): Promise<GiteaConnectionStatus> => {
    return getGiteaConnectionStatus()
  })
}
