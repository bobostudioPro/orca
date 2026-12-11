import { toast } from 'sonner'
import { gitLabApiFor } from '@/runtime/repository-gitlab/gitlab-owner-api'
import { forgeOwnerHostIdForWorkspace } from '@/runtime/source-control/forge/forge-credential-target'
import { translate } from '@/i18n/i18n'
import { codeHostErrorText } from '@/lib/source-control/remote/code-host-error-copy'
import { saveGiteaHostedReviewTitle } from '../../hosted-review/provider-actions/hosted-review-gitea-actions'
import { saveGiteeHostedReviewTitle } from '../../hosted-review/provider-actions/hosted-review-gitee-actions'
import { saveCnbHostedReviewTitle } from '../../hosted-review/provider-actions/hosted-review-cnb-actions'
import type { HostedReviewInfo } from '../../../../../../shared/source-control/hosted-review/hosted-review-contracts'
import type { PRInfo } from '../../../../../../shared/github/pull-requests/pull-request-types'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'

export async function saveHostedReviewTitle(args: {
  repo: Repo
  worktree: Worktree | null | undefined
  review: HostedReviewInfo
  pr: PRInfo | null
  title: string
}): Promise<boolean> {
  const failedMessage = translate(
    'taskProviders.linear.titleUpdateFailed',
    'Failed to update title'
  )
  try {
    if (args.review.provider === 'gitlab') {
      const selector = {
        repoPath: args.repo.path,
        repoId: args.repo.id,
        repoOwnerExecutionHostId: forgeOwnerHostIdForWorkspace(args.repo, args.worktree)
      }
      const result = await gitLabApiFor(selector).updateMR({
        ...selector,
        iid: args.review.number,
        projectRef: args.review.gitlabProject,
        updates: { title: args.title }
      })
      if (!result.ok) {
        toast.error(codeHostErrorText(result))
      }
      return result.ok
    }
    if (args.review.provider === 'gitea') {
      const result = await saveGiteaHostedReviewTitle({
        repo: args.repo,
        worktree: args.worktree,
        prNumber: args.review.number,
        title: args.title
      })
      if (!result.ok) {
        toast.error(codeHostErrorText(result))
      }
      return result.ok
    }
    if (args.review.provider === 'gitee') {
      const result = await saveGiteeHostedReviewTitle({
        repo: args.repo,
        worktree: args.worktree,
        workItemNumber: args.review.number,
        title: args.title
      })
      if (!result.ok) {
        toast.error(codeHostErrorText(result))
      }
      return result.ok
    }
    if (args.review.provider === 'cnb') {
      const result = await saveCnbHostedReviewTitle({
        repo: args.repo,
        worktree: args.worktree,
        prNumber: args.review.number,
        title: args.title
      })
      if (!result.ok) {
        toast.error(codeHostErrorText(result))
      }
      return result.ok
    }
    const saved =
      args.pr !== null &&
      (await window.api.gh.updatePRTitle({
        repoPath: args.repo.path,
        repoId: args.repo.id,
        prNumber: args.pr.number,
        title: args.title,
        prRepo: args.pr.prRepo ?? null
      }))
    if (!saved) {
      toast.error(failedMessage)
    }
    return saved
  } catch {
    toast.error(failedMessage)
    return false
  }
}
