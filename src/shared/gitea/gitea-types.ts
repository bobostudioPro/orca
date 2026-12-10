import type { PRCheckDetail } from '../github/checks/check-types'
import type { PRComment } from '../github/comments/comment-types'
import type {
  CheckStatus,
  PRMergeableState,
  ProviderCheckSummary
} from '../github/pull-requests/pull-request-types'
import type { ExecutionHostId } from '../execution-host/execution-host'

export type GiteaTaskView = 'prs' | 'issues'

export type GiteaTaskState = 'open' | 'closed' | 'all'

export type GiteaWorkItemType = 'pr' | 'issue'

export type GiteaWorkItemState = 'open' | 'closed' | 'merged' | 'draft'

export type GiteaWorkItemLabel = {
  name: string
  color: string
}

export type GiteaWorkItem = {
  type: GiteaWorkItemType
  number: number
  title: string
  state: GiteaWorkItemState
  url: string
  updatedAt: string
  author: string | null
  authorAvatarUrl?: string | null
  labels: GiteaWorkItemLabel[]
  reviewers?: string[]
  mergeable?: PRMergeableState
  checksSummary?: ProviderCheckSummary
  headSha?: string
  headRef?: string
  repoId?: string
  repoHostId?: ExecutionHostId
}

export type GiteaTaskListError = {
  type: 'auth_required' | 'forbidden' | 'not_found' | 'unreachable' | 'unknown'
  message: string
}

export type GiteaTaskListResult = {
  items: GiteaWorkItem[]
  page: number
  limit: number
  hasMore: boolean
  error?: GiteaTaskListError
}

export type GiteaPRCheckSummary = {
  number: number
  status: CheckStatus
  checksSummary?: ProviderCheckSummary
}

export type GiteaPRFile = {
  path: string
  oldPath?: string
  status: 'added' | 'modified' | 'removed' | 'renamed' | 'copied' | 'changed' | 'unchanged'
  additions: number
  deletions: number
  patch?: string
}

export type GiteaWorkItemDetails = {
  number: number
  type: GiteaWorkItemType
  title: string
  state: GiteaWorkItemState
  body: string
  author: string | null
  authorAvatarUrl?: string | null
  createdAt: string
  updatedAt: string
  url: string
  labels: GiteaWorkItemLabel[]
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

export type GiteaMutationFailureCode =
  | 'auth_required'
  | 'forbidden'
  | 'not_found'
  | 'not_mergeable'
  | 'conflict'
  | 'validation'
  | 'unreachable'
  | 'unknown'

export type GiteaMutationResult =
  | { ok: true }
  | { ok: false; error: string; errorCode?: GiteaMutationFailureCode }

export type GiteaPullRequestUpdate = {
  title?: string
  state?: 'open' | 'closed'
  readyForReview?: true
  expectedTitle?: string
  /** Issues share the comment API but change state on `/issues`, not `/pulls`. */
  target?: 'issue'
}

export type GiteaCommentResult =
  | { ok: true; comment: PRComment }
  | { ok: false; error: string; errorCode?: GiteaMutationFailureCode }
