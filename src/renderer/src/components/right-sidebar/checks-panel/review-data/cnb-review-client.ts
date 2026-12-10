import type { CnbWorkItemDetails } from '../../../../../../shared/cnb/cnb-types'
import type { HostedReviewInfo as ChecksPanelReview } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import { cnbApiFor, RuntimeCapabilityMissingError } from '@/runtime/repository-cnb/cnb-owner-api'
import { CNB_HOSTED_REVIEW_UPDATE_REQUIRED_MESSAGE } from '../../../../../../shared/source-control/runtime/source-control-runtime-capabilities'

export function isCnbChecksPanelReview(
  review: ChecksPanelReview | null
): review is ChecksPanelReview & { provider: 'cnb' } {
  return review?.provider === 'cnb'
}

export async function fetchCnbPRDetailsForChecks(args: {
  repoPath: string
  repoId?: string
  prNumber: number
  headSha?: string | null
  repoOwnerExecutionHostId?: string
}): Promise<CnbWorkItemDetails> {
  try {
    return await cnbApiFor(args).workItemDetails({
      repoPath: args.repoPath,
      repoId: args.repoId,
      repoOwnerExecutionHostId: args.repoOwnerExecutionHostId,
      prNumber: args.prNumber,
      type: 'pr'
    })
  } catch (error) {
    if (error instanceof RuntimeCapabilityMissingError) {
      throw new Error(CNB_HOSTED_REVIEW_UPDATE_REQUIRED_MESSAGE)
    }
    throw error
  }
}
