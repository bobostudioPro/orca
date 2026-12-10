import { cnbApiFor } from '@/runtime/repository-cnb/cnb-owner-api'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { forgeOwnerHostIdForWorkspace } from '@/runtime/source-control/forge/forge-credential-target'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import type {
  CnbCommentResult,
  CnbMutationResult,
  CnbPullRequestUpdate
} from '../../../../../../shared/cnb/cnb-types'

function selector(repo: Repo) {
  return {
    repoPath: repo.path,
    repoId: repo.id,
    repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
  }
}

export async function mergeCnbHostedReview(args: {
  repo: Repo
  prNumber: number
  method?: 'merge' | 'squash' | 'rebase'
}): Promise<CnbMutationResult> {
  return cnbApiFor(selector(args.repo)).mergePR({
    ...selector(args.repo),
    prNumber: args.prNumber,
    method: args.method
  })
}

export async function updateCnbHostedReviewState(args: {
  repo: Repo
  prNumber: number
  nextState: 'open' | 'closed'
}): Promise<CnbMutationResult> {
  return cnbApiFor(selector(args.repo)).updatePR({
    ...selector(args.repo),
    prNumber: args.prNumber,
    updates: { state: args.nextState }
  })
}

export async function updateCnbHostedReview(args: {
  repo: Repo
  prNumber: number
  updates: CnbPullRequestUpdate
}): Promise<CnbMutationResult> {
  return cnbApiFor(selector(args.repo)).updatePR({
    ...selector(args.repo),
    prNumber: args.prNumber,
    updates: args.updates
  })
}

export async function markCnbHostedReviewReadyForReview(args: {
  repo: Repo
  prNumber: number
  expectedTitle?: string
}): Promise<CnbMutationResult> {
  return updateCnbHostedReview({
    repo: args.repo,
    prNumber: args.prNumber,
    updates: args.expectedTitle ? { expectedTitle: args.expectedTitle } : {}
  })
}

export async function saveCnbHostedReviewTitle(args: {
  repo: Repo
  worktree: Worktree | null | undefined
  prNumber: number
  title: string
}): Promise<CnbMutationResult> {
  return cnbApiFor({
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

export async function addCnbHostedReviewComment(args: {
  repo: Repo
  prNumber: number
  body: string
}): Promise<CnbCommentResult> {
  return cnbApiFor(selector(args.repo)).addPRComment({
    ...selector(args.repo),
    prNumber: args.prNumber,
    body: args.body
  })
}
