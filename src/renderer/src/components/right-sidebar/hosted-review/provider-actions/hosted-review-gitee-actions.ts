import { giteeApiFor } from '@/runtime/repository-gitee/gitee-owner-api'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { forgeOwnerHostIdForWorkspace } from '@/runtime/source-control/forge/forge-credential-target'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import type {
  GiteeCommentResult,
  GiteeMutationResult,
  GiteePullRequestUpdate,
  GiteeWorkItemNumber
} from '../../../../../../shared/gitee/gitee-types'

function selector(repo: Repo) {
  return {
    repoPath: repo.path,
    repoId: repo.id,
    repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
  }
}

export async function mergeGiteeHostedReview(args: {
  repo: Repo
  prNumber: number
  method?: 'merge' | 'squash' | 'rebase'
}): Promise<GiteeMutationResult> {
  return giteeApiFor(selector(args.repo)).mergePR({
    ...selector(args.repo),
    prNumber: args.prNumber,
    method: args.method
  })
}

export async function updateGiteeHostedReviewState(args: {
  repo: Repo
  workItemNumber: GiteeWorkItemNumber
  nextState: 'open' | 'closed'
}): Promise<GiteeMutationResult> {
  return giteeApiFor(selector(args.repo)).updatePR({
    ...selector(args.repo),
    workItemNumber: args.workItemNumber,
    updates: { state: args.nextState }
  })
}

export async function updateGiteeHostedReview(args: {
  repo: Repo
  workItemNumber: GiteeWorkItemNumber
  updates: GiteePullRequestUpdate
}): Promise<GiteeMutationResult> {
  return giteeApiFor(selector(args.repo)).updatePR({
    ...selector(args.repo),
    workItemNumber: args.workItemNumber,
    updates: args.updates
  })
}

export async function markGiteeHostedReviewReadyForReview(args: {
  repo: Repo
  prNumber: number
  expectedTitle?: string
}): Promise<GiteeMutationResult> {
  return updateGiteeHostedReview({
    repo: args.repo,
    workItemNumber: args.prNumber,
    updates: {
      readyForReview: true,
      ...(args.expectedTitle ? { expectedTitle: args.expectedTitle } : {})
    }
  })
}

export async function saveGiteeHostedReviewTitle(args: {
  repo: Repo
  worktree: Worktree | null | undefined
  workItemNumber: GiteeWorkItemNumber
  title: string
}): Promise<GiteeMutationResult> {
  return giteeApiFor({
    repoPath: args.repo.path,
    repoId: args.repo.id,
    repoOwnerExecutionHostId: forgeOwnerHostIdForWorkspace(args.repo, args.worktree)
  }).updatePR({
    repoPath: args.repo.path,
    repoId: args.repo.id,
    workItemNumber: args.workItemNumber,
    updates: { title: args.title }
  })
}

export async function addGiteeHostedReviewComment(args: {
  repo: Repo
  workItemNumber: GiteeWorkItemNumber
  body: string
  target?: 'issue'
}): Promise<GiteeCommentResult> {
  return giteeApiFor(selector(args.repo)).addPRComment({
    ...selector(args.repo),
    workItemNumber: args.workItemNumber,
    body: args.body,
    target: args.target
  })
}
