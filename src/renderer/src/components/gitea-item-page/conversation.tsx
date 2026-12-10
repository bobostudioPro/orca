import { useState } from 'react'
import { MessageSquare, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import CommentMarkdown from '@/components/comment-markdown/CommentMarkdown'
import { formatRelativeTime } from '@/components/github/work-item-state-presentation'
import { cn } from '@/lib/class-names'
import { isScreenSubmitShortcut } from '@/lib/keyboard/screen-submit-shortcut'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import type { ProviderCheckSummary } from '../../../../shared/github/pull-requests/pull-request-types'
import type { GiteaWorkItemDetails } from '../../../../shared/gitea/gitea-types'

function CommentAvatar({
  author,
  avatarUrl
}: {
  author: string
  avatarUrl?: string | null
}): React.JSX.Element {
  if (avatarUrl) {
    return <img src={avatarUrl} alt="" className="size-6 shrink-0 rounded-full" />
  }
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground">
      {author.slice(0, 1).toUpperCase()}
    </span>
  )
}

function SidebarCard({
  title,
  children
}: {
  title: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="rounded-lg border border-border/50 bg-card shadow-xs">
      <div className="border-b border-border/50 px-3 py-2 text-[12px] font-medium text-foreground">
        {title}
      </div>
      <div className="px-3 py-2 text-[12px] text-muted-foreground">{children}</div>
    </div>
  )
}

export function GiteaConversationTab({
  details,
  isPr,
  checksSummary,
  loading,
  submitting,
  onOpenChecks,
  onSubmitComment
}: {
  details: GiteaWorkItemDetails | null
  isPr: boolean
  checksSummary: ProviderCheckSummary | null
  loading: boolean
  submitting: boolean
  onOpenChecks: () => void
  onSubmitComment: (body: string) => Promise<boolean>
}): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const [commentBody, setCommentBody] = useState('')
  const submit = async (): Promise<void> => {
    const body = commentBody.trim()
    if (!body || submitting) {
      return
    }
    if (await onSubmitComment(body)) {
      setCommentBody('')
    }
  }
  const comments = details?.comments ?? []
  const checksLabel =
    checksSummary && checksSummary.total > 0
      ? t('auto.components.giteaItemPage.checksPassed', '{{passed}}/{{total}} checks passed', {
          passed: checksSummary.passed,
          total: checksSummary.total
        })
      : t('auto.components.giteaItemPage.checksNone', 'No checks reported')
  return (
    <div className={cn('grid min-w-0 gap-5 px-6 py-4', isPr && 'grid-cols-[minmax(0,1fr)_300px]')}>
      <div className="flex min-w-0 flex-col gap-4">
        <div className="rounded-lg border border-border/50 bg-card shadow-xs">
          <div className="flex items-center gap-2 border-b border-border/50 px-3 py-2 text-[12px] text-muted-foreground">
            <span className="font-medium text-foreground">
              {details?.author ?? t('auto.components.PullRequestPage.77d9388fb0', 'unknown')}
            </span>
            {details?.updatedAt ? (
              <span>
                {t('auto.components.giteaItemPage.updated', 'updated {{time}}', {
                  time: formatRelativeTime(details.updatedAt, intlLocale)
                })}
              </span>
            ) : null}
          </div>
          <div className="px-4 py-4 text-[14px] leading-relaxed text-foreground">
            {loading && !details ? (
              <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <span className="size-3.5 animate-spin rounded-full border-2 border-muted-foreground/40 border-t-transparent" />
                {t('auto.components.giteaItemPage.loading', 'Loading…')}
              </div>
            ) : details?.body?.trim() ? (
              <CommentMarkdown
                content={details.body}
                variant="document"
                className="min-w-0 max-w-full overflow-hidden break-words text-[14px] leading-relaxed [&_a]:break-all [&_code]:break-words [&_pre]:max-w-full"
              />
            ) : (
              <span className="italic text-muted-foreground">
                {t('auto.components.giteaItemPage.noDescription', 'No description provided.')}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <MessageSquare className="size-4 text-muted-foreground" />
          <span className="text-[13px] font-medium text-foreground">
            {t('auto.components.giteaItemPage.comments', 'Comments')}
          </span>
          {comments.length > 0 ? (
            <span className="rounded-full border border-border/50 bg-muted/30 px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">
              {comments.length}
            </span>
          ) : null}
        </div>

        {comments.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/50 px-3 py-6 text-left text-[13px] text-muted-foreground">
            {t('auto.components.giteaItemPage.noComments', 'No comments yet.')}
          </div>
        ) : (
          <div className="flex min-w-0 flex-col gap-3">
            {comments.map((comment) => (
              <div
                key={comment.id}
                className="min-w-0 rounded-lg border border-border/50 bg-card shadow-xs"
              >
                <div className="flex min-w-0 items-center gap-2 border-b border-border/50 px-3 py-2 text-[12px] text-muted-foreground">
                  <CommentAvatar author={comment.author} avatarUrl={comment.authorAvatarUrl} />
                  <span className="min-w-0 truncate font-medium text-foreground">
                    {comment.author}
                  </span>
                  <span className="shrink-0">
                    {comment.createdAt ? formatRelativeTime(comment.createdAt, intlLocale) : ''}
                  </span>
                </div>
                <div className="px-4 py-3">
                  <CommentMarkdown
                    content={comment.body}
                    variant="document"
                    className="min-w-0 max-w-full overflow-hidden break-words text-[14px] leading-relaxed [&_a]:break-all [&_code]:break-words [&_pre]:max-w-full"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="relative mt-1">
          <Textarea
            value={commentBody}
            onChange={(event) => setCommentBody(event.target.value)}
            onKeyDown={(event) => {
              if (isScreenSubmitShortcut(event) && commentBody.trim()) {
                event.preventDefault()
                void submit()
              }
            }}
            placeholder={t('auto.components.giteaItemPage.commentPlaceholder', 'Add a comment…')}
            aria-label={t('auto.components.giteaItemPage.commentPlaceholder', 'Add a comment…')}
            rows={4}
            disabled={submitting}
            className="h-20 max-h-[240px] min-h-20 resize-none pb-12 pr-12 text-[13px] leading-5"
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="icon-sm"
                className="absolute bottom-3 right-3 shadow-sm"
                disabled={submitting || commentBody.trim().length === 0}
                onClick={() => void submit()}
                aria-label={t('auto.components.giteaItemPage.sendComment', 'Send comment')}
              >
                {submitting ? (
                  <span className="size-4 animate-spin rounded-full border-2 border-current/40 border-t-transparent" />
                ) : (
                  <Send className="size-4" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {t('auto.components.giteaItemPage.sendComment', 'Send comment')}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {isPr ? (
        <div className="flex h-fit flex-col gap-5 xl:sticky xl:top-4">
          <SidebarCard title={t('auto.components.giteaItemPage.assignees', 'Assignees')}>
            {details?.assignees?.length
              ? details.assignees.join(', ')
              : t('auto.components.giteaItemPage.sidebarNone', 'None')}
          </SidebarCard>
          <SidebarCard title={t('auto.components.giteaItemPage.reviewers', 'Reviewers')}>
            {details?.reviewers?.length
              ? details.reviewers.join(', ')
              : t('auto.components.giteaItemPage.noReviewers', 'No reviewers requested')}
          </SidebarCard>
          <button
            type="button"
            onClick={onOpenChecks}
            className="overflow-hidden rounded-lg border border-border/50 bg-card text-left shadow-xs"
          >
            <div className="border-b border-border/50 px-3 py-2 text-[12px] font-medium text-foreground">
              {t('auto.components.giteaItemPage.checks', 'Checks')}
            </div>
            <div className="px-3 py-3 text-[12px] text-muted-foreground">{checksLabel}</div>
          </button>
        </div>
      ) : null}
    </div>
  )
}
