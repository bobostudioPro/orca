import type { Repo } from '../../../../shared/repository/repo-types'
import { getRepoRoutingConnectionId } from '../../../../shared/execution-host/execution-host'
import type { HostedReviewExecutionOptions } from '../../../source-control/hosted-review-git-options'
import type {
  GiteePullRequestUpdate,
  GiteeWorkItemNumber
} from '../../../../shared/gitee/gitee-types'
import type { PRCheckDetail } from '../../../../shared/github/checks/check-types'
import { getGiteeCheckRunDetails } from '../../../gitee/checks'
import {
  getGiteePRCheckSummaries,
  listGiteeIssues,
  listGiteePullRequests
} from '../../../gitee/task-list'
import {
  addGiteePullRequestComment,
  getGiteeWorkItemDetails,
  mergeGiteePullRequest,
  updateGiteePullRequest
} from '../../../gitee/reviews'
import { getGiteePullRequestFiles } from '../../../gitee/work-item-details'
import { getGiteeRepoRef } from '../../../gitee/repository-ref'

type LocalGitArgs = [] | [{ wslDistro?: string }]

export type RuntimeGiteeCommandsDeps = {
  resolveRepo: (selector: string) => Promise<Repo>
  getLocalGitArgs: (repo: Repo) => LocalGitArgs
}

function hostedOptions(
  deps: RuntimeGiteeCommandsDeps,
  repo: Repo
): HostedReviewExecutionOptions | undefined {
  const wslDistro = deps.getLocalGitArgs(repo)[0]?.wslDistro
  return wslDistro ? { localGitExecOptions: { wslDistro } } : undefined
}

export class RuntimeGiteeCommands {
  constructor(private readonly deps: RuntimeGiteeCommandsDeps) {}

  async listGiteeRepoPRs(
    repoSelector: string,
    state?: 'open' | 'closed' | 'merged' | 'all',
    page?: number,
    limit?: number
  ) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return listGiteePullRequests({
      repoPath: repo.path,
      state,
      page,
      limit,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async listGiteeRepoIssues(
    repoSelector: string,
    state?: 'open' | 'closed' | 'all',
    page?: number,
    limit?: number
  ) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return listGiteeIssues({
      repoPath: repo.path,
      state,
      page,
      limit,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async getGiteeRepoPRChecks(
    repoSelector: string,
    items: { number: number; headSha?: string | null }[]
  ) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return getGiteePRCheckSummaries({
      repoPath: repo.path,
      items,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async getGiteeRepoWorkItemDetails(
    repoSelector: string,
    workItemNumber: GiteeWorkItemNumber,
    headSha?: string | null,
    type?: 'pr' | 'issue'
  ) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return getGiteeWorkItemDetails({
      repoPath: repo.path,
      prNumber: workItemNumber,
      headSha,
      type,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async getGiteeRepoPRFiles(repoSelector: string, prNumber: number) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return getGiteePullRequestFiles({
      repoPath: repo.path,
      prNumber,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async getGiteeRepoCheckRunDetails(repoSelector: string, check: PRCheckDetail) {
    const repo = await this.deps.resolveRepo(repoSelector)
    const repoRef = await getGiteeRepoRef(
      repo.path,
      getRepoRoutingConnectionId(repo),
      this.deps.getLocalGitArgs(repo)[0] ?? {}
    )
    return repoRef ? getGiteeCheckRunDetails(repoRef, check) : null
  }

  async mergeGiteeRepoPR(
    repoSelector: string,
    prNumber: number,
    method?: 'merge' | 'squash' | 'rebase'
  ) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return mergeGiteePullRequest({
      repoPath: repo.path,
      prNumber,
      method,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async updateGiteeRepoPR(
    repoSelector: string,
    workItemNumber: GiteeWorkItemNumber,
    updates: GiteePullRequestUpdate
  ) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return updateGiteePullRequest({
      repoPath: repo.path,
      prNumber: workItemNumber,
      updates,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }

  async addGiteeRepoPRComment(
    repoSelector: string,
    workItemNumber: GiteeWorkItemNumber,
    body: string,
    target?: 'issue'
  ) {
    const repo = await this.deps.resolveRepo(repoSelector)
    return addGiteePullRequestComment({
      repoPath: repo.path,
      prNumber: workItemNumber,
      body,
      target,
      connectionId: getRepoRoutingConnectionId(repo),
      options: hostedOptions(this.deps, repo)
    })
  }
}
