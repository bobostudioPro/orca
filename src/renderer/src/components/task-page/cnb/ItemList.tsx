import { ArrowRight, ExternalLink } from 'lucide-react'
import { RailPageScroll } from '@/components/rail-page/RailPage'
import { cn } from '@/lib/class-names'
import { LIST_TABLE_SPAN_TRACKS_CLASS } from '@/lib/list-interaction/list-table-layout'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import type { CnbWorkItem } from '../../../../../shared/cnb/cnb-types'
import type { TaskPageComposerActionsModel } from '../use-task-page-composer-actions'
import { getWorkItemRepo } from '@/lib/work-items/work-item-repo-row'
import { getTaskPageRepoSourceContext } from '@/lib/work-items/task-repo-source-context'
import { presentCnbPRMergeState } from '../../right-sidebar/hosted-review/provider-actions/cnb-pr-merge-state'
import { getChecksLabel, getChecksPillTone } from '../task-page-checks-pill'
import { CnbReviewers, CnbRowActions } from './RowActions'

const CNB_PR_GRID = 'grid-cols-[72px_minmax(0,2.4fr)_96px_minmax(0,1fr)_108px_96px_84px_108px]'
const CNB_ISSUE_GRID = 'grid-cols-[80px_minmax(0,3fr)_110px_minmax(0,2fr)_90px_108px]'

function CnbChecksPill({ item }: { item: CnbWorkItem }): React.JSX.Element {
  const t = useTranslate()
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center rounded-full border px-2 py-0.5 text-[10px] font-medium',
        getChecksPillTone(item)
      )}
    >
      <span className="truncate">{getChecksLabel(item, t)}</span>
    </span>
  )
}

function CnbMergeLabel({ item }: { item: CnbWorkItem }): React.JSX.Element {
  const t = useTranslate()
  const presentation = presentCnbPRMergeState(
    { state: item.state, mergeable: item.mergeable ?? 'UNKNOWN' },
    t
  )
  return (
    <span className="truncate text-xs text-muted-foreground" title={presentation.tooltip}>
      {presentation.label}
    </span>
  )
}

export function TaskPageCnbItemList({
  model
}: {
  model: TaskPageComposerActionsModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const intlLocale = useIntlLocale()
  const {
    cnbView,
    cnbItems,
    cnbLoading,
    cnbError,
    cnbEmptyState,
    displayedCnbItems,
    cnbSearchQuery,
    handleOpenOrUseCnbItem,
    selectedRepos,
    setCnbItems,
    setCnbRefreshNonce,
    openTaskPage
  } = model
  const isPrs = cnbView === 'prs'
  const grid = isPrs ? CNB_PR_GRID : CNB_ISSUE_GRID
  const openCnbDetail = (item: CnbWorkItem): void => {
    const repo = item.repoId
      ? getWorkItemRepo(selectedRepos, {
          repoId: item.repoId,
          ...(item.repoHostId ? { repoHostId: item.repoHostId } : {})
        })
      : undefined
    openTaskPage(
      {
        taskSource: 'cnb',
        preselectedRepoId: item.repoId,
        openCnbWorkItem: item,
        openCnbSourceContext: repo ? getTaskPageRepoSourceContext(repo, 'cnb') : null,
        openCnbInitialTab: 'conversation'
      },
      { recordTasksInteraction: false }
    )
  }
  return (
    <div className="flex min-h-0 max-h-full flex-col overflow-hidden bg-background">
      <div
        className={cn(
          'flex-none grid gap-3 border-b border-border/50 rail-page-row-gutter py-2 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground',
          grid
        )}
      >
        <span>{t('auto.components.TaskPage.eb10c32872', 'ID')}</span>
        <span>{t('auto.components.TaskPage.16cba35bee', 'Title')}</span>
        <span>{t('auto.components.TaskPage.00b7ffb952', 'Type / State')}</span>
        {isPrs ? (
          <>
            <span>{t('auto.components.TaskPage.cnbReviewersColumn', 'Reviewers')}</span>
            <span>{t('auto.components.TaskPage.cnbChecksColumn', 'Checks')}</span>
            <span>{t('auto.components.TaskPage.cnbMergeColumn', 'Merge')}</span>
          </>
        ) : (
          <span>{t('auto.components.TaskPage.cnbLabelsColumn', 'Labels')}</span>
        )}
        <span>{t('auto.components.TaskPage.f362667d55', 'Updated')}</span>
        <span />
      </div>
      <RailPageScroll className="min-h-0 flex-initial overflow-y-auto scrollbar-sleek">
        {cnbError ? (
          <div className="border-b border-border px-4 py-4 text-sm text-destructive">
            {cnbError}
          </div>
        ) : null}
        {cnbLoading && cnbItems.length === 0 ? (
          <div className="divide-y divide-border/50">
            {Array.from({ length: 12 }).map((_, index) => (
              <div
                key={index}
                className={cn(
                  'grid gap-3 rail-page-row-gutter py-2',
                  grid,
                  LIST_TABLE_SPAN_TRACKS_CLASS
                )}
              >
                <div className="h-4 w-16 animate-pulse rounded bg-muted/70" />
                <div className="h-4 w-3/5 animate-pulse rounded bg-muted/70" />
                <div className="h-3 w-20 animate-pulse rounded bg-muted/60" />
                {isPrs ? (
                  <>
                    <div className="h-3 w-16 animate-pulse rounded bg-muted/60" />
                    <div className="h-3 w-20 animate-pulse rounded bg-muted/60" />
                    <div className="h-3 w-20 animate-pulse rounded bg-muted/60" />
                  </>
                ) : (
                  <div className="h-3 w-20 animate-pulse rounded bg-muted/60" />
                )}
                <div className="h-3 w-12 animate-pulse rounded bg-muted/60" />
                <div />
              </div>
            ))}
          </div>
        ) : null}
        {!cnbLoading && displayedCnbItems.length === 0 && !cnbError ? (
          <div className="px-4 py-12 text-center">
            {cnbSearchQuery.trim() && cnbItems.length > 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('auto.components.TaskPage.cnbSearchEmpty', 'No work items match this filter.')}
              </p>
            ) : (
              <>
                <p className="text-base font-medium text-foreground">{cnbEmptyState.title}</p>
                <p className="mt-2 text-sm text-muted-foreground">{cnbEmptyState.description}</p>
              </>
            )}
          </div>
        ) : null}
        <div className="divide-y divide-border/50">
          {displayedCnbItems.map((item) => (
            <div
              role="button"
              tabIndex={0}
              key={`${item.repoId}:${item.repoHostId ?? ''}:${item.type}:${item.number}`}
              onClick={(event) => {
                event.preventDefault()
                openCnbDetail(item)
              }}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) {
                  return
                }
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  openCnbDetail(item)
                }
              }}
              className={cn(
                'grid cursor-pointer gap-3 rail-page-row-gutter py-2 text-left hover:bg-muted/50',
                grid,
                LIST_TABLE_SPAN_TRACKS_CLASS
              )}
            >
              <span className="font-mono text-xs text-muted-foreground">#{item.number}</span>
              <span className="min-w-0 truncate text-sm">{item.title}</span>
              <span className="text-xs text-muted-foreground">
                {item.type === 'pr'
                  ? t('auto.components.TaskPage.cnbPrType', 'PR')
                  : t('auto.components.TaskPage.cnbIssueType', 'Issue')}{' '}
                · {item.state}
              </span>
              {isPrs ? (
                <>
                  <span className="min-w-0">
                    <CnbReviewers reviewers={item.reviewers} />
                  </span>
                  <span className="min-w-0">
                    <CnbChecksPill item={item} />
                  </span>
                  <span className="min-w-0">
                    <CnbMergeLabel item={item} />
                  </span>
                </>
              ) : (
                <span className="flex min-w-0 flex-wrap gap-1 overflow-hidden">
                  {item.labels.slice(0, 3).map((label) => (
                    <span
                      key={label.name}
                      className="max-w-[110px] truncate rounded-full px-1.5 py-0.5 text-[10px] text-foreground"
                      style={{
                        backgroundColor: `${label.color}33`,
                        border: `1px solid ${label.color}`
                      }}
                      title={label.name}
                    >
                      {label.name}
                    </span>
                  ))}
                </span>
              )}
              <span className="text-xs text-muted-foreground">
                {item.updatedAt ? new Date(item.updatedAt).toLocaleDateString(intlLocale) : ''}
              </span>
              <div className="flex items-center justify-end gap-1">
                <CnbRowActions
                  item={item}
                  repo={
                    item.repoId
                      ? (getWorkItemRepo(selectedRepos, {
                          repoId: item.repoId,
                          ...(item.repoHostId ? { repoHostId: item.repoHostId } : {})
                        }) ?? null)
                      : null
                  }
                  onChanged={(patch) => {
                    setCnbItems((current) =>
                      current.map((row) =>
                        row.repoId === item.repoId &&
                        row.repoHostId === item.repoHostId &&
                        row.type === item.type &&
                        row.number === item.number
                          ? { ...row, ...patch }
                          : row
                      )
                    )
                    setCnbRefreshNonce((nonce) => nonce + 1)
                  }}
                />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={(event) => {
                        event.stopPropagation()
                        handleOpenOrUseCnbItem(item)
                      }}
                      aria-label={
                        item.type === 'pr'
                          ? t(
                              'auto.components.TaskPage.startWorkspaceFromPr',
                              'Start workspace from PR {{number}}',
                              { number: item.number }
                            )
                          : t(
                              'auto.components.TaskPage.startWorkspaceFromIssue',
                              'Start workspace from issue {{number}}',
                              { number: item.number }
                            )
                      }
                    >
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" sideOffset={6}>
                    {t('auto.components.TaskPage.9497f2787c', 'Start workspace')}
                  </TooltipContent>
                </Tooltip>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    openAppHttpLink(item.url, { event })
                  }}
                  aria-label={t('auto.components.TaskPage.openInCnb', 'Open in CNB')}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <ExternalLink className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </RailPageScroll>
    </div>
  )
}
