import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import { OptionalFiniteNumber, OptionalString, requiredString } from '../rpc-param-primitives'
import type { GiteeWorkItemNumber } from '../../gitee/gitee-types'

export const GiteeRepoSelector = lazyZodSchema(() =>
  z.object({
    repo: requiredString('Missing repo selector')
  })
)

const GiteeWorkItemNumberParam = lazyZodSchema(() =>
  z.union([z.number().int().positive(), z.string().trim().min(1)])
)

export const GiteeWorkItemDetailsParams = lazyZodSchema(() =>
  GiteeRepoSelector.extend({
    workItemNumber: GiteeWorkItemNumberParam,
    headSha: OptionalString,
    background: z.boolean().optional(),
    type: z.enum(['pr', 'issue']).optional()
  })
)

export const GiteeMergePRParams = lazyZodSchema(() =>
  GiteeRepoSelector.extend({
    prNumber: z.number().int().positive(),
    method: z.enum(['merge', 'squash', 'rebase']).optional()
  })
)

export const GiteeUpdatePRParams = lazyZodSchema(() =>
  GiteeRepoSelector.extend({
    workItemNumber: GiteeWorkItemNumberParam,
    updates: z.object({
      title: z.string().optional(),
      body: z.string().optional(),
      state: z.enum(['open', 'closed']).optional(),
      readyForReview: z.literal(true).optional(),
      expectedTitle: z.string().optional()
    })
  })
)

export const GiteeAddPRCommentParams = lazyZodSchema(() =>
  GiteeRepoSelector.extend({
    workItemNumber: GiteeWorkItemNumberParam,
    body: requiredString('Missing comment body'),
    target: z.enum(['issue']).optional()
  })
)

export const GiteeConnectParams = lazyZodSchema(() =>
  z.object({
    token: requiredString('Missing Gitee access token')
  })
)

const GiteePullRequestList = lazyZodSchema(() =>
  GiteeRepoSelector.extend({
    state: z.enum(['open', 'closed', 'merged', 'all']).optional(),
    page: OptionalFiniteNumber,
    limit: OptionalFiniteNumber
  })
)

export const GiteeListPRsParams = GiteePullRequestList

export const GiteeListIssuesParams = lazyZodSchema(() =>
  GiteeRepoSelector.extend({
    state: z.enum(['open', 'closed', 'all']).optional(),
    page: OptionalFiniteNumber,
    limit: OptionalFiniteNumber
  })
)

export const GiteePRFilesParams = lazyZodSchema(() =>
  GiteeRepoSelector.extend({
    prNumber: z.number().int().positive()
  })
)

export const GiteeCheckRunDetailsParams = lazyZodSchema(() =>
  GiteeRepoSelector.extend({
    check: z.object({
      checkRunId: z.number().int().positive(),
      name: z.string(),
      status: z.enum(['queued', 'in_progress', 'completed']),
      conclusion: z
        .enum([
          'success',
          'failure',
          'cancelled',
          'timed_out',
          'neutral',
          'skipped',
          'pending',
          'action_required'
        ])
        .nullable(),
      url: z.string().nullable(),
      description: z.string().optional()
    })
  })
)

export const GiteePRChecksParams = lazyZodSchema(() =>
  GiteeRepoSelector.extend({
    items: z
      .array(
        z.object({
          number: z.number().int().positive(),
          headSha: OptionalString
        })
      )
      .min(1)
      .max(50)
  })
)

export type { GiteeWorkItemNumber }
