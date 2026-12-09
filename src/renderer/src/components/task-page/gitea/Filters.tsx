import type { TaskPageComposerActionsModel } from '../use-task-page-composer-actions'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { RailPageRefreshButton } from '@/components/rail-page/RailPageHeader'
import { RailPageFilterButton, RailPageViews } from '@/components/rail-page/RailPageToolbar'
import {
  getGiteaFilters,
  getGiteaViewOptions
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

export function TaskPageGiteaFilters({
  model
}: {
  model: TaskPageComposerActionsModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const {
    giteaView,
    setGiteaView,
    giteaFilter,
    setGiteaFilter,
    giteaLoading,
    giteaSearchQuery,
    setGiteaSearchQuery,
    setGiteaRefreshNonce
  } = model
  const refresh = (
    <RailPageRefreshButton
      label={t('auto.components.TaskPage.giteaRefresh', 'Refresh Gitea / Forgejo work items')}
      busy={giteaLoading}
      onRefresh={() => setGiteaRefreshNonce((nonce) => nonce + 1)}
    />
  )
  const controls = (
    <div className="flex items-center gap-2">
      <Input
        value={giteaSearchQuery}
        onChange={(event) => setGiteaSearchQuery(event.target.value)}
        placeholder={t('auto.components.TaskPage.giteaSearchPlaceholder', 'Filter by title or #')}
        aria-label={t(
          'auto.components.TaskPage.giteaSearchLabel',
          'Filter Gitea / Forgejo work items'
        )}
        density="compact"
        className="w-48"
      />
      <Popover>
        <PopoverTrigger asChild>
          <RailPageFilterButton activeCount={Number(giteaFilter !== 'open')} />
        </PopoverTrigger>
        <PopoverContent align="end">
          <div className="flex flex-wrap items-center gap-2 p-2">
            {getGiteaFilters().map(({ id, label }) => (
              <FilterChip
                key={id}
                label={label}
                active={giteaFilter === id}
                onSelect={() => {
                  setGiteaFilter(id)
                  setGiteaRefreshNonce((nonce) => nonce + 1)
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
          label={t('auto.components.TaskPage.giteaSourceLabel', 'Gitea / Forgejo')}
          value={giteaView}
          onValueChange={setGiteaView}
          onReselect={setGiteaView}
          items={getGiteaViewOptions().map(({ id, label }) => ({ value: id, label }))}
        />
      }
      actions={refresh}
      controls={controls}
    />
  )
}
