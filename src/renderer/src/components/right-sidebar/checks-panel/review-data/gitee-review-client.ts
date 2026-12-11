import type { PRCheckDetail } from '../../../../../../shared/github/checks/check-types'
import type { PRComment } from '../../../../../../shared/github/comments/comment-types'
import type { HostedReviewInfo as ChecksPanelReview } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import { GITEE_HOSTED_REVIEW_UPDATE_REQUIRED_MESSAGE } from '../../../../../../shared/source-control/runtime/source-control-runtime-capabilities'
import {
  giteeApiFor,
  RuntimeCapabilityMissingError
} from '@/runtime/repository-gitee/gitee-owner-api'

export function isGiteeChecksPanelReview(
  review: ChecksPanelReview | null
): review is ChecksPanelReview & { provider: 'gitee' } {
  return review?.provider === 'gitee'
}

export async function fetchGiteePRDetailsForChecks(args: {
  repoPath: string
  repoId?: string
  prNumber: number
  headSha?: string | null
  repoOwnerExecutionHostId?: string
  background?: boolean
}): Promise<{ checks: PRCheckDetail[]; comments: PRComment[] }> {
  try {
    const details = await giteeApiFor(args).workItemDetails({
      repoPath: args.repoPath,
      repoId: args.repoId,
      repoOwnerExecutionHostId: args.repoOwnerExecutionHostId,
      workItemNumber: args.prNumber,
      type: 'pr',
      headSha: args.headSha,
      ...(args.background ? { background: true } : {})
    })
    return { checks: details.checks, comments: details.comments }
  } catch (error) {
    if (error instanceof RuntimeCapabilityMissingError) {
      throw new Error(GITEE_HOSTED_REVIEW_UPDATE_REQUIRED_MESSAGE)
    }
    throw error
  }
}
