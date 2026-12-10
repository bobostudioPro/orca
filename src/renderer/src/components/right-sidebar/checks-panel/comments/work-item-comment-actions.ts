import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { HostedReviewInfo } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import type { GiteaCommentResult } from '../../../../../../shared/gitea/gitea-types'
import type { CnbCommentResult } from '../../../../../../shared/cnb/cnb-types'
import { addGiteaHostedReviewComment } from '../../hosted-review/provider-actions/hosted-review-gitea-actions'
import { addCnbHostedReviewComment } from '../../hosted-review/provider-actions/hosted-review-cnb-actions'
import { checksPanelHostedReviewAsyncResultKey } from '../refresh/checks-panel-async-result-key'
import { buildPRCommentConversationReplyBody } from './pr-comment-conversation-reply-body'

export type WorkItemCommentResult = GiteaCommentResult | CnbCommentResult

export async function addWorkItemPanelComment(args: {
  provider: 'gitea' | 'cnb'
  repo: Repo
  review: HostedReviewInfo
  hostedReviewCacheKey: string
  branch: string
  body: string
}): Promise<{ result: WorkItemCommentResult; requestKey: string }> {
  const result =
    args.provider === 'cnb'
      ? await addCnbHostedReviewComment({
          repo: args.repo,
          prNumber: args.review.number,
          body: args.body
        })
      : await addGiteaHostedReviewComment({
          repo: args.repo,
          prNumber: args.review.number,
          body: args.body
        })
  return {
    result,
    requestKey: checksPanelHostedReviewAsyncResultKey(
      args.hostedReviewCacheKey,
      args.branch,
      args.provider,
      args.review.number,
      undefined,
      args.review.headSha
    )
  }
}

export async function replyWorkItemPanelComment(args: {
  provider: 'gitea' | 'cnb'
  repo: Repo
  review: HostedReviewInfo
  hostedReviewCacheKey: string
  branch: string
  author: string
  body: string
}): Promise<{ result: WorkItemCommentResult; requestKey: string }> {
  return addWorkItemPanelComment({
    ...args,
    body: buildPRCommentConversationReplyBody(args.author, args.body)
  })
}
