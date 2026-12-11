import type { PRCheckDetail } from '../github/checks/check-types'
import type { PRComment } from '../github/comments/comment-types'
import type {
  CheckStatus,
  PRMergeableState,
  ProviderCheckSummary
} from '../github/pull-requests/pull-request-types'
import type { ExecutionHostId } from '../execution-host/execution-host'

/** Pull requests use the repo-wide integer; issues use Gitee's alphanumeric code (e.g. ICK4D6). */
export type GiteeWorkItemNumber = number | string

export type GiteeTaskView = 'prs' | 'issues'

export type GiteePullRequestState = 'open' | 'closed' | 'merged' | 'all'

export type GiteeIssueStateFilter = 'open' | 'closed' | 'all'

export type GiteeWorkItemType = 'pr' | 'issue'

export type GiteeWorkItemState = 'open' | 'closed' | 'merged' | 'draft'

export type GiteeWorkItemLabel = {
  name: string
  color: string
}

type GiteeWorkItemBase = {
  title: string
  url: string
  updatedAt: string
  author: string | null
  authorAvatarUrl?: string | null
  labels: GiteeWorkItemLabel[]
  repoId?: string
  repoHostId?: ExecutionHostId
}

export type GiteePullRequestWorkItem = GiteeWorkItemBase & {
  type: 'pr'
  number: number
  state: GiteeWorkItemState
  reviewers?: string[]
  mergeable: PRMergeableState
  checksSummary?: ProviderCheckSummary
  headSha?: string
  headRef?: string
}

export type GiteeIssueWorkItem = GiteeWorkItemBase & {
  type: 'issue'
  number: string
  state: 'open' | 'closed'
}

export type GiteeWorkItem = GiteePullRequestWorkItem | GiteeIssueWorkItem

export type GiteeTaskListError = {
  type: 'auth_required' | 'forbidden' | 'not_found' | 'unreachable' | 'unknown'
  message: string
}

export type GiteeTaskListResult = {
  items: GiteeWorkItem[]
  page: number
  limit: number
  hasMore: boolean
  error?: GiteeTaskListError
}

export type GiteePRCheckSummary = {
  number: number
  status: CheckStatus
  checksSummary?: ProviderCheckSummary
}

export type GiteePRFile = {
  path: string
  oldPath?: string
  status: 'added' | 'modified' | 'removed' | 'renamed' | 'copied' | 'changed' | 'unchanged'
  additions: number
  deletions: number
  patch?: string
}

type GiteeWorkItemDetailsBase = {
  title: string
  body: string
  author: string | null
  authorAvatarUrl?: string | null
  createdAt: string
  updatedAt: string
  url: string
  labels: GiteeWorkItemLabel[]
  comments: PRComment[]
}

export type GiteeIssueWorkItemDetails = GiteeWorkItemDetailsBase & {
  type: 'issue'
  number: string
  state: 'open' | 'closed'
  assignees?: string[]
  checks: PRCheckDetail[]
  checksSummary: ProviderCheckSummary
}

export type GiteePullRequestWorkItemDetails = GiteeWorkItemDetailsBase & {
  type: 'pr'
  number: number
  state: GiteeWorkItemState
  assignees?: string[]
  reviewers?: string[]
  headRef?: string
  baseRef?: string
  mergeable?: PRMergeableState
  headSha?: string
  checks: PRCheckDetail[]
  checksSummary: ProviderCheckSummary
}

export type GiteeWorkItemDetails = GiteeIssueWorkItemDetails | GiteePullRequestWorkItemDetails

export type GiteeMutationFailureCode =
  | 'auth_required'
  | 'forbidden'
  | 'not_found'
  | 'not_mergeable'
  | 'conflict'
  | 'validation'
  | 'unreachable'
  | 'unknown'

export type GiteeMutationResult =
  | { ok: true }
  | { ok: false; error: string; errorCode?: GiteeMutationFailureCode }

export type GiteePullRequestUpdate = {
  title?: string
  body?: string
  state?: 'open' | 'closed'
  /** Gitee stores draft as a PR flag, so this clears it instead of rewriting a title prefix. */
  readyForReview?: true
  expectedTitle?: string
}

export type GiteeCommentResult =
  | { ok: true; comment: PRComment }
  | { ok: false; error: string; errorCode?: GiteeMutationFailureCode }
