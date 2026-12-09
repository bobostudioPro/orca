import type { Repo } from '../../../../shared/repository/repo-types'
import { getRepoRoutingConnectionId } from '../../../../shared/execution-host/execution-host'
import type { HostedReviewExecutionOptions } from '../../../source-control/hosted-review-git-options'
import type { GiteaTaskState } from '../../../../shared/gitea/gitea-types'
import {
  getGiteaPRCheckSummaries,
  listGiteaIssues,
  listGiteaPullRequests
} from '../../../gitea/task-list'
import {
  addGiteaPullRequestComment,
  getGiteaWorkItemDetails,
  mergeGiteaPullRequest,
  updateGiteaPullRequest,
  type GiteaPullRequestUpdate
} from '../../../gitea/reviews'
import { getGiteaPullRequestFiles } from '../../../gitea/work-item-details'

type LocalGitArgs = [] | [{ wslDistro?: string }]

export type RuntimeGiteaCommandsDeps = {
  resolveRepo: (selector: string) => Promise<Repo>
  getLocalGitArgs: (repo: Repo) => LocalGitArgs
}

function hostedOptions(
  deps: RuntimeGiteaCommandsDeps,
  repo: Repo
): HostedReviewExecutionOptions | undefined {
  const wslDistro = deps.getLocalGitArgs(repo)[0]?.wslDistro
  return wslDistro ? { localGitExecOptions: { wslDistro } } : undefined
}

export class RuntimeGiteaCommands {
  constructor(private readonly deps: RuntimeGiteaCommandsDeps) {}

  async listGiteaRepoPRs(
    repoSelector: string,
    state?: GiteaTaskState,
    page?: number,
    limit?: number
  ) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return listGiteaPullRequests({
      repoPath: repo.path,
      state,
      page,
      limit,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async listGiteaRepoIssues(
    repoSelector: string,
    state?: GiteaTaskState,
    page?: number,
    limit?: number
  ) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return listGiteaIssues({
      repoPath: repo.path,
      state,
      page,
      limit,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async getGiteaRepoPRChecks(
    repoSelector: string,
    items: { number: number; headSha?: string | null }[]
  ) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return getGiteaPRCheckSummaries({
      repoPath: repo.path,
      items,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async getGiteaRepoWorkItemDetails(
    repoSelector: string,
    prNumber: number,
    headSha?: string | null,
    type?: 'pr' | 'issue'
  ) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return getGiteaWorkItemDetails({
      repoPath: repo.path,
      prNumber,
      headSha,
      type,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async getGiteaRepoPRFiles(repoSelector: string, prNumber: number) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return getGiteaPullRequestFiles({
      repoPath: repo.path,
      prNumber,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async mergeGiteaRepoPR(
    repoSelector: string,
    prNumber: number,
    method?: 'merge' | 'squash' | 'rebase'
  ) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return mergeGiteaPullRequest({
      repoPath: repo.path,
      prNumber,
      method,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async updateGiteaRepoPR(repoSelector: string, prNumber: number, updates: GiteaPullRequestUpdate) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return updateGiteaPullRequest({
      repoPath: repo.path,
      prNumber,
      updates,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async addGiteaRepoPRComment(repoSelector: string, prNumber: number, body: string) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return addGiteaPullRequestComment({
      repoPath: repo.path,
      prNumber,
      body,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }
}
