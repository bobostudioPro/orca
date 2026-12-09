import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { HostedReviewInfo } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import type { GiteaCommentResult } from '../../../../../../shared/gitea/gitea-types'
import { addGiteaHostedReviewComment } from '../../hosted-review/provider-actions/hosted-review-gitea-actions'
import { checksPanelHostedReviewAsyncResultKey } from '../refresh/checks-panel-async-result-key'
import { buildPRCommentConversationReplyBody } from './pr-comment-conversation-reply-body'

export async function addGiteaPanelComment(args: {
  repo: Repo
  review: HostedReviewInfo
  hostedReviewCacheKey: string
  branch: string
  body: string
}): Promise<{ result: GiteaCommentResult; requestKey: string }> {
  const result = await addGiteaHostedReviewComment({
    repo: args.repo,
    prNumber: args.review.number,
    body: args.body
  })
  return {
    result,
    requestKey: checksPanelHostedReviewAsyncResultKey(
      args.hostedReviewCacheKey,
      args.branch,
      'gitea',
      args.review.number,
      undefined,
      args.review.headSha
    )
  }
}

export async function replyGiteaPanelComment(args: {
  repo: Repo
  review: HostedReviewInfo
  hostedReviewCacheKey: string
  branch: string
  author: string
  body: string
}): Promise<{ result: GiteaCommentResult; requestKey: string }> {
  return addGiteaPanelComment({
    ...args,
    body: buildPRCommentConversationReplyBody(args.author, args.body)
  })
}
