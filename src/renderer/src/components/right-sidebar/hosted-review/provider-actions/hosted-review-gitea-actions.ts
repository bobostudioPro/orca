import { giteaApiFor } from '@/runtime/repository-gitea/gitea-owner-api'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { forgeOwnerHostIdForWorkspace } from '@/runtime/source-control/forge/forge-credential-target'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import type {
  GiteaCommentResult,
  GiteaMutationResult,
  GiteaPullRequestUpdate
} from '../../../../../../shared/gitea/gitea-types'

function selector(repo: Repo) {
  return {
    repoPath: repo.path,
    repoId: repo.id,
    repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
  }
}

export async function mergeGiteaHostedReview(args: {
  repo: Repo
  prNumber: number
  method?: 'merge' | 'squash' | 'rebase'
}): Promise<GiteaMutationResult> {
  return giteaApiFor(selector(args.repo)).mergePR({
    ...selector(args.repo),
    prNumber: args.prNumber,
    method: args.method
  })
}

export async function updateGiteaHostedReviewState(args: {
  repo: Repo
  prNumber: number
  nextState: 'open' | 'closed'
}): Promise<GiteaMutationResult> {
  return giteaApiFor(selector(args.repo)).updatePR({
    ...selector(args.repo),
    prNumber: args.prNumber,
    updates: { state: args.nextState }
  })
}

export async function updateGiteaHostedReview(args: {
  repo: Repo
  prNumber: number
  updates: GiteaPullRequestUpdate
}): Promise<GiteaMutationResult> {
  return giteaApiFor(selector(args.repo)).updatePR({
    ...selector(args.repo),
    prNumber: args.prNumber,
    updates: args.updates
  })
}

export async function markGiteaHostedReviewReadyForReview(args: {
  repo: Repo
  prNumber: number
  expectedTitle?: string
}): Promise<GiteaMutationResult> {
  return updateGiteaHostedReview({
    repo: args.repo,
    prNumber: args.prNumber,
    updates: {
      readyForReview: true,
      ...(args.expectedTitle ? { expectedTitle: args.expectedTitle } : {})
    }
  })
}

export async function saveGiteaHostedReviewTitle(args: {
  repo: Repo
  worktree: Worktree | null | undefined
  prNumber: number
  title: string
}): Promise<GiteaMutationResult> {
  return giteaApiFor({
    repoPath: args.repo.path,
    repoId: args.repo.id,
    repoOwnerExecutionHostId: forgeOwnerHostIdForWorkspace(args.repo, args.worktree)
  }).updatePR({
    repoPath: args.repo.path,
    repoId: args.repo.id,
    prNumber: args.prNumber,
    updates: { title: args.title }
  })
}

export async function addGiteaHostedReviewComment(args: {
  repo: Repo
  prNumber: number
  body: string
}): Promise<GiteaCommentResult> {
  return giteaApiFor(selector(args.repo)).addPRComment({
    ...selector(args.repo),
    prNumber: args.prNumber,
    body: args.body
  })
}
