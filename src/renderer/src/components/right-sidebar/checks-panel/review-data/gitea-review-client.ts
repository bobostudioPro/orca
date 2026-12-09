import type { GiteaWorkItemDetails } from '../../../../../../shared/gitea/gitea-types'
import type { HostedReviewInfo as ChecksPanelReview } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import {
  giteaApiFor,
  RuntimeCapabilityMissingError
} from '@/runtime/repository-gitea/gitea-owner-api'
import { GITEA_HOSTED_REVIEW_UPDATE_REQUIRED_MESSAGE } from '../../../../../../shared/source-control/runtime/source-control-runtime-capabilities'

export function isGiteaChecksPanelReview(
  review: ChecksPanelReview | null
): review is ChecksPanelReview & { provider: 'gitea' } {
  return review?.provider === 'gitea'
}

export async function fetchGiteaPRDetailsForChecks(args: {
  repoPath: string
  repoId?: string
  prNumber: number
  headSha?: string | null
  repoOwnerExecutionHostId?: string
  background?: boolean
}): Promise<GiteaWorkItemDetails> {
  try {
    return await giteaApiFor(args).workItemDetails({
      repoPath: args.repoPath,
      repoId: args.repoId,
      repoOwnerExecutionHostId: args.repoOwnerExecutionHostId,
      prNumber: args.prNumber,
      headSha: args.headSha,
      ...(args.background ? { background: true } : {})
    })
  } catch (error) {
    if (error instanceof RuntimeCapabilityMissingError) {
      throw new Error(GITEA_HOSTED_REVIEW_UPDATE_REQUIRED_MESSAGE)
    }
    throw error
  }
}
