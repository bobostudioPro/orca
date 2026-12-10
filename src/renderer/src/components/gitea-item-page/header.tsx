import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  Copy,
  ExternalLink,
  GitMerge,
  MessageSquareText,
  MoreHorizontal,
  RotateCcw,
  XCircle
} from 'lucide-react'
import { ButtonGroup } from '@/components/ui/button-group'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatRelativeTime } from '@/components/github/work-item-state-presentation'
import type { GiteaWorkItem, GiteaWorkItemDetails } from '../../../../shared/gitea/gitea-types'

const MERGE_METHODS = ['merge', 'squash', 'rebase'] as const

function repoLabelFromUrl(url: string): { owner: string; repo: string } | null {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean)
    return parts.length >= 2 ? { owner: parts[0], repo: parts[1] } : null
  } catch {
    return null
  }
}

function stateTone(state: GiteaWorkItem['state']): string {
  if (state === 'merged') {
    return 'bg-purple-600 text-white'
  }
  if (state === 'closed') {
    return 'bg-red-600 text-white'
  }
  return 'bg-emerald-600 text-white'
}

export function GiteaItemHeader({
  workItem,
  details,
  state,
  stateLabel,
  Icon,
  backLabel,
  canClose,
  canReopen,
  stateBusy,
  onClose,
  onUse,
  onCopyLink,
  onChangeState
}: {
  workItem: GiteaWorkItem
  details: GiteaWorkItemDetails | null
  state: GiteaWorkItem['state']
  stateLabel: string
  Icon: React.ComponentType<{ className?: string }>
  backLabel: string
  canClose: boolean
  canReopen: boolean
  stateBusy: boolean
  onClose: () => void
  onUse: () => void
  onCopyLink: () => void
  onChangeState: (next: 'open' | 'closed') => void
}): React.JSX.Element {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const repoLabel = repoLabelFromUrl(workItem.url)
  const title = details?.title ?? workItem.title
  const author = details?.author ?? workItem.author
  const authorAvatarUrl = details?.authorAvatarUrl ?? workItem.authorAvatarUrl
  const canReview = workItem.type === 'pr' && /^https?:\/\//i.test(workItem.url)
  const reviewUrl = `${workItem.url.replace(/\/$/, '')}/files`
  return (
    <div className="flex-none border-b border-border/60">
      <div className="flex h-11 min-w-0 items-center gap-2 px-6 text-[13px] text-muted-foreground">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-toolbar"
              className="-ml-1.5"
              onClick={onClose}
              aria-label={backLabel}
            >
              <ChevronLeft className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6}>
            {backLabel}
          </TooltipContent>
        </Tooltip>
        {repoLabel ? (
          <span className="min-w-0 truncate @max-lg:hidden">
            {repoLabel.owner}
            <span className="mx-1 text-muted-foreground/40">/</span>
            <span className="text-foreground">{repoLabel.repo}</span>
          </span>
        ) : null}
        <span className="shrink-0 font-mono">#{workItem.number}</span>
        <span className="min-w-0 flex-1" />
        {canReview ? (
          <Button
            type="button"
            variant="outline"
            size="toolbar"
            onClick={(event) => openAppHttpLink(reviewUrl, { event, destination: 'system' })}
          >
            <MessageSquareText className="size-3.5" />
            <span className="@max-lg:hidden">
              {t('auto.components.giteaItemPage.review', 'Review')}
            </span>
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="toolbar"
          className="@max-lg:hidden"
          onClick={onUse}
        >
          <ArrowRight className="size-3.5" />
          {t('auto.components.giteaItemPage.startWorkspace', 'Start workspace')}
        </Button>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-toolbar"
              className="-mr-1.5"
              aria-label={t('auto.components.TaskPage.giteaRowActions', 'Work item actions')}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            <DropdownMenuItem onSelect={onCopyLink}>
              <Copy className="size-4" />
              {t('auto.components.giteaItemPage.copyLink', 'Copy link')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openAppHttpLink(workItem.url)}>
              <ExternalLink className="size-4" />
              {t('auto.components.giteaItemPage.openWeb', 'Open on Gitea / Forgejo')}
            </DropdownMenuItem>
            {canClose ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  disabled={stateBusy}
                  onSelect={() => onChangeState('closed')}
                >
                  <XCircle className="size-4" />
                  {t('auto.components.TaskPage.giteaClose', 'Close')}
                </DropdownMenuItem>
              </>
            ) : null}
            {canReopen ? (
              <DropdownMenuItem disabled={stateBusy} onSelect={() => onChangeState('open')}>
                <RotateCcw className="size-4" />
                {t('auto.components.TaskPage.giteaReopen', 'Reopen')}
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <h1
        className="line-clamp-2 break-words px-6 pt-1 text-[18px] font-semibold leading-snug text-foreground @max-2xl:text-[16px]"
        title={title}
      >
        {title}
      </h1>
      <div className="flex h-[34px] min-w-0 items-center gap-2.5 overflow-hidden whitespace-nowrap px-6 text-[12px] text-muted-foreground">
        <span
          className={cn(
            'inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-2 font-medium',
            stateTone(state)
          )}
        >
          <Icon className="size-3" />
          {stateLabel}
        </span>
        <span className="flex min-w-0 shrink-[3] items-center gap-1.5 @max-lg:hidden">
          {author ? (
            authorAvatarUrl ? (
              <img
                src={authorAvatarUrl}
                alt=""
                className="size-4 shrink-0 rounded-full border border-border/50 object-cover"
              />
            ) : (
              <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-muted text-[9px] font-medium">
                {author.slice(0, 1).toUpperCase()}
              </span>
            )
          ) : null}
          <span className="truncate font-medium text-foreground">
            {author ?? t('auto.components.PullRequestPage.77d9388fb0', 'unknown')}
          </span>
        </span>
        {workItem.type === 'pr' && details?.baseRef ? (
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              className="min-w-0 max-w-[40%] shrink-0 truncate rounded-md border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-[12px] text-foreground"
              title={details.baseRef}
            >
              {details.baseRef}
            </span>
            <ArrowLeft className="size-3.5 shrink-0 text-muted-foreground/70" />
            {details.headRef ? (
              <span
                className="min-w-0 truncate rounded-md border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-[12px] text-foreground"
                title={details.headRef}
              >
                {details.headRef}
              </span>
            ) : null}
          </span>
        ) : null}
        <span className="min-w-0 flex-1" />
        <span className="shrink-0 @max-2xl:hidden">
          {workItem.updatedAt ? formatRelativeTime(workItem.updatedAt, intlLocale) : ''}
        </span>
      </div>
    </div>
  )
}

export function GiteaStatusStrip({
  mergeLabel,
  canMerge,
  mergeBusy,
  showMerge,
  onMerge
}: {
  mergeLabel: string
  canMerge: boolean
  mergeBusy: boolean
  showMerge: boolean
  onMerge: (method: (typeof MERGE_METHODS)[number]) => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border/60 bg-muted/30 px-6 text-[13px]">
      <span
        className={cn(
          'size-2 shrink-0 rounded-full',
          canMerge ? 'bg-status-success' : 'bg-muted-foreground'
        )}
        aria-hidden
      />
      <span className="min-w-0 truncate text-foreground">{mergeLabel}</span>
      <span className="min-w-0 flex-1" />
      {showMerge ? (
        <DropdownMenu modal={false}>
          <ButtonGroup className="min-w-0">
            <Button
              type="button"
              variant="merge"
              size="toolbar"
              className="min-w-0 shrink"
              disabled={!canMerge || mergeBusy}
              onClick={() => onMerge('merge')}
            >
              {mergeBusy ? (
                <span className="size-3.5 animate-spin rounded-full border-2 border-current/40 border-t-transparent" />
              ) : (
                <GitMerge className="size-3.5" />
              )}
              <span className="truncate @max-lg:hidden">
                {t('auto.components.giteaItemPage.createMerge', 'Create merge commit')}
              </span>
              <span className="hidden @max-lg:inline">
                {t('auto.components.TaskPage.giteaMerge', 'Merge')}
              </span>
            </Button>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="merge"
                size="icon-toolbar"
                disabled={!canMerge || mergeBusy}
                aria-label={t('auto.components.giteaItemPage.mergeOptions', 'Merge options')}
              >
                <ChevronDown className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
          </ButtonGroup>
          <DropdownMenuContent align="end" side="bottom" className="w-52">
            {MERGE_METHODS.map((method) => (
              <DropdownMenuItem key={method} disabled={mergeBusy} onSelect={() => onMerge(method)}>
                <GitMerge className="size-4" />
                {method === 'squash'
                  ? t('auto.components.TaskPage.giteaSquash', 'Squash')
                  : method === 'rebase'
                    ? t('auto.components.TaskPage.giteaRebase', 'Rebase')
                    : t('auto.components.TaskPage.giteaMerge', 'Merge')}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  )
}
