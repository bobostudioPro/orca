import type { PRCheckDetail } from '../github/checks/check-types'
import type { PRComment } from '../github/comments/comment-types'
import type {
  CheckStatus,
  PRMergeableState,
  ProviderCheckSummary
} from '../github/pull-requests/pull-request-types'
import type { ExecutionHostId } from '../execution-host/execution-host'

export type CnbTaskView = 'prs' | 'issues'

export type CnbTaskState = 'open' | 'closed' | 'all'

export type CnbWorkItemType = 'pr' | 'issue'

export type CnbWorkItemState = 'open' | 'closed' | 'merged' | 'draft'

export type CnbWorkItemLabel = {
  name: string
  color: string
}

export type CnbWorkItem = {
  type: CnbWorkItemType
  number: number
  title: string
  state: CnbWorkItemState
  url: string
  updatedAt: string
  author: string | null
  authorAvatarUrl?: string | null
  labels: CnbWorkItemLabel[]
  reviewers?: string[]
  mergeable?: PRMergeableState
  checksSummary?: ProviderCheckSummary
  headSha?: string
  headRef?: string
  repoId?: string
  repoHostId?: ExecutionHostId
}

export type CnbTaskListError = {
  type: 'auth_required' | 'forbidden' | 'not_found' | 'unreachable' | 'unknown'
  message: string
}

export type CnbTaskListResult = {
  items: CnbWorkItem[]
  page: number
  limit: number
  hasMore: boolean
  error?: CnbTaskListError
}

export type CnbPRCheckSummary = {
  number: number
  status: CheckStatus
  checksSummary?: ProviderCheckSummary
}

export type CnbPRFile = {
  path: string
  oldPath?: string
  status: 'added' | 'modified' | 'removed' | 'renamed' | 'copied' | 'changed' | 'unchanged'
  additions: number
  deletions: number
  patch?: string
}

export type CnbWorkItemDetails = {
  number: number
  type: CnbWorkItemType
  title: string
  state: CnbWorkItemState
  body: string
  author: string | null
  authorAvatarUrl?: string | null
  createdAt: string
  updatedAt: string
  url: string
  labels: CnbWorkItemLabel[]
  assignees?: string[]
  reviewers?: string[]
  headRef?: string
  baseRef?: string
  mergeable?: PRMergeableState
  headSha?: string
  checks: PRCheckDetail[]
  checksSummary: ProviderCheckSummary
  comments: PRComment[]
}

export type CnbMutationFailureCode =
  | 'auth_required'
  | 'forbidden'
  | 'not_found'
  | 'not_mergeable'
  | 'conflict'
  | 'validation'
  | 'unreachable'
  | 'unknown'

export type CnbMutationResult =
  | { ok: true }
  | { ok: false; error: string; errorCode?: CnbMutationFailureCode }

export type CnbPullRequestUpdate = {
  title?: string
  state?: 'open' | 'closed'
  expectedTitle?: string
  target?: 'issue'
}

export type CnbCommentResult =
  | { ok: true; comment: PRComment }
  | { ok: false; error: string; errorCode?: CnbMutationFailureCode }
