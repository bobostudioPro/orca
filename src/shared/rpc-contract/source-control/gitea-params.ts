import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import { OptionalFiniteNumber, OptionalString, requiredString } from '../rpc-param-primitives'

export const GiteaRepoSelector = lazyZodSchema(() =>
  z.object({
    repo: requiredString('Missing repo selector')
  })
)

export const GiteaWorkItemDetailsParams = lazyZodSchema(() =>
  GiteaRepoSelector.extend({
    prNumber: z.number().int().positive(),
    headSha: OptionalString,
    background: z.boolean().optional(),
    type: z.enum(['pr', 'issue']).optional()
  })
)

export const GiteaMergePRParams = lazyZodSchema(() =>
  GiteaRepoSelector.extend({
    prNumber: z.number().int().positive(),
    method: z.enum(['merge', 'squash', 'rebase']).optional()
  })
)

export const GiteaUpdatePRParams = lazyZodSchema(() =>
  GiteaRepoSelector.extend({
    prNumber: z.number().int().positive(),
    updates: z.object({
      title: z.string().optional(),
      state: z.enum(['open', 'closed']).optional(),
      readyForReview: z.literal(true).optional(),
      expectedTitle: z.string().optional(),
      target: z.enum(['issue']).optional()
    })
  })
)

export const GiteaAddPRCommentParams = lazyZodSchema(() =>
  GiteaRepoSelector.extend({
    prNumber: z.number().int().positive(),
    body: requiredString('Missing comment body')
  })
)

export const GiteaConnectParams = lazyZodSchema(() =>
  z.object({
    baseUrl: requiredString('Missing Gitea / Forgejo server URL'),
    token: requiredString('Missing Gitea / Forgejo token')
  })
)

const GiteaTaskList = lazyZodSchema(() =>
  GiteaRepoSelector.extend({
    state: z.enum(['open', 'closed', 'all']).optional(),
    page: OptionalFiniteNumber,
    limit: OptionalFiniteNumber
  })
)

export const GiteaListPRsParams = GiteaTaskList
export const GiteaListIssuesParams = GiteaTaskList

export const GiteaPRFilesParams = lazyZodSchema(() =>
  GiteaRepoSelector.extend({
    prNumber: z.number().int().positive()
  })
)

export const GiteaPRChecksParams = lazyZodSchema(() =>
  GiteaRepoSelector.extend({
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
