import type { TaskPageComposerActionsModel } from '../use-task-page-composer-actions'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { RailPageRefreshButton } from '@/components/rail-page/RailPageHeader'
import { RailPageFilterButton, RailPageViews } from '@/components/rail-page/RailPageToolbar'
import {
  getCnbFilters,
  getCnbViewOptions
} from '@/components/task-page/task-page-localized-options'
import { TaskPageListBands } from '../ListBands'
import { TaskPageRepositoryScope } from '../RepositoryScope'

function FilterChip({
  label,
  active,
  onSelect
}: {
  label: string
  active: boolean
  onSelect: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onSelect}
      className={cn(
        'rounded-md border px-2 py-1 text-xs transition',
        active
          ? 'border-border/50 bg-foreground/90 text-background backdrop-blur-md'
          : 'border-border/50 bg-transparent text-foreground hover:bg-muted/50'
      )}
    >
      {label}
    </button>
  )
}

export function TaskPageCnbFilters({
  model
}: {
  model: TaskPageComposerActionsModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const {
    cnbView,
    setCnbView,
    cnbFilter,
    setCnbFilter,
    cnbLoading,
    cnbSearchQuery,
    setCnbSearchQuery,
    setCnbRefreshNonce
  } = model
  const refresh = (
    <RailPageRefreshButton
      label={t('auto.components.TaskPage.cnbRefresh', 'Refresh CNB work items')}
      busy={cnbLoading}
      onRefresh={() => setCnbRefreshNonce((nonce) => nonce + 1)}
    />
  )
  const controls = (
    <div className="flex items-center gap-2">
      <Input
        value={cnbSearchQuery}
        onChange={(event) => setCnbSearchQuery(event.target.value)}
        placeholder={t('auto.components.TaskPage.cnbSearchPlaceholder', 'Filter by title or #')}
        aria-label={t('auto.components.TaskPage.cnbSearchLabel', 'Filter CNB work items')}
        density="compact"
        className="w-48"
      />
      <Popover>
        <PopoverTrigger asChild>
          <RailPageFilterButton activeCount={Number(cnbFilter !== 'open')} />
        </PopoverTrigger>
        <PopoverContent align="end">
          <div className="flex flex-wrap items-center gap-2 p-2">
            {getCnbFilters().map(({ id, label }) => (
              <FilterChip
                key={id}
                label={label}
                active={cnbFilter === id}
                onSelect={() => {
                  setCnbFilter(id)
                  setCnbRefreshNonce((nonce) => nonce + 1)
                }}
              />
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
  return (
    <TaskPageListBands
      model={model}
      scope={<TaskPageRepositoryScope model={model} />}
      views={
        <RailPageViews
          label={t('auto.components.TaskPage.cnbSourceLabel', 'CNB')}
          value={cnbView}
          onValueChange={setCnbView}
          onReselect={setCnbView}
          items={getCnbViewOptions().map(({ id, label }) => ({ value: id, label }))}
        />
      }
      actions={refresh}
      controls={controls}
    />
  )
}
