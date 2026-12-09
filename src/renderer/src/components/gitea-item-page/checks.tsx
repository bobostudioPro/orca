import { CheckCircle2, Circle, ExternalLink, ListChecks, LoaderCircle, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { PRCheckDetail } from '../../../../shared/github/checks/check-types'
import type { ProviderCheckSummary } from '../../../../shared/github/pull-requests/pull-request-types'

function CheckIcon({ check }: { check: PRCheckDetail }): React.JSX.Element {
  if (check.status === 'queued' || check.status === 'in_progress') {
    return <LoaderCircle className="size-4 shrink-0 animate-spin text-status-warning" />
  }
  if (check.conclusion === 'success') {
    return <CheckCircle2 className="size-4 shrink-0 text-status-success" />
  }
  if (check.conclusion === 'failure' || check.conclusion === 'timed_out') {
    return <XCircle className="size-4 shrink-0 text-destructive" />
  }
  if (check.conclusion === 'cancelled' || check.conclusion === 'action_required') {
    return <XCircle className="size-4 shrink-0 text-status-warning" />
  }
  return <Circle className="size-4 shrink-0 text-muted-foreground" />
}

export function GiteaChecksTab({
  checks,
  summary,
  loading,
  onRefresh
}: {
  checks: PRCheckDetail[]
  summary: ProviderCheckSummary | null
  loading: boolean
  onRefresh: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-6 py-4">
      <div className="flex items-center gap-2">
        <ListChecks className="size-4 text-muted-foreground" />
        <span className="text-[13px] font-medium text-foreground">
          {summary && summary.total > 0
            ? t(
                'auto.components.giteaItemPage.checksPassed',
                '{{passed}}/{{total}} checks passed',
                { passed: summary.passed, total: summary.total }
              )
            : t('auto.components.giteaItemPage.checksNone', 'No checks reported')}
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          className="ml-auto"
          onClick={onRefresh}
          disabled={loading}
          aria-label={t('auto.components.giteaItemPage.refreshChecks', 'Refresh checks')}
        >
          <LoaderCircle className={cn('size-3.5', loading && 'animate-spin')} />
        </Button>
      </div>

      {checks.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border/50 px-3 py-6 text-left text-[13px] text-muted-foreground">
          {t('auto.components.giteaItemPage.checksNone', 'No checks reported')}
        </div>
      ) : (
        <div className="divide-y divide-border/50 rounded-lg border border-border/50 bg-card">
          {checks.map((check) => (
            <div
              key={`${check.name}:${check.url ?? ''}`}
              className="flex min-w-0 gap-2 px-3 py-2.5"
            >
              <CheckIcon check={check} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium text-foreground">{check.name}</div>
                {check.description ? (
                  <div className="mt-0.5 break-words text-[12px] text-muted-foreground">
                    {check.description}
                  </div>
                ) : null}
              </div>
              {check.url ? (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="shrink-0"
                  onClick={(event) => openAppHttpLink(check.url ?? '', { event })}
                  aria-label={t('auto.components.giteaItemPage.openCheck', 'Open check')}
                >
                  <ExternalLink className="size-3.5" />
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
