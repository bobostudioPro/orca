import { useMemo, useState } from 'react'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { CnbWorkItem } from '../../../../../shared/cnb/cnb-types'
import { getRepoBackedTaskEmptyState } from '../task-page-empty-state'
import type { CnbTaskFilter, CnbTaskViewKind } from '../task-page-localized-options'

export function useTaskPageCnbState(selectedRepos: readonly Repo[]) {
  const [cnbView, setCnbView] = useState<CnbTaskViewKind>('prs')
  const [cnbFilter, setCnbFilter] = useState<CnbTaskFilter>('open')
  const [cnbItems, setCnbItems] = useState<CnbWorkItem[]>([])
  const [cnbListQueryKey, setCnbListQueryKey] = useState<string | null>(null)
  const [cnbLoading, setCnbLoading] = useState(false)
  const [cnbError, setCnbError] = useState<string | null>(null)
  const [cnbRefreshNonce, setCnbRefreshNonce] = useState(0)
  const [cnbSearchQuery, setCnbSearchQuery] = useState('')
  const cnbEmptyState = useMemo(
    () =>
      getRepoBackedTaskEmptyState({
        provider: 'cnb',
        selectedRepoCount: selectedRepos.length,
        cnbView
      }),
    [cnbView, selectedRepos.length]
  )
  const displayedCnbItems = useMemo(() => {
    const query = cnbSearchQuery.trim().toLowerCase()
    return cnbItems.filter((item) => {
      if (cnbView === 'prs' ? item.type !== 'pr' : item.type !== 'issue') {
        return false
      }
      return (
        !query || item.title.toLowerCase().includes(query) || String(item.number).includes(query)
      )
    })
  }, [cnbItems, cnbSearchQuery, cnbView])
  return {
    cnbView,
    setCnbView,
    cnbFilter,
    setCnbFilter,
    cnbItems,
    setCnbItems,
    cnbListQueryKey,
    setCnbListQueryKey,
    cnbLoading,
    setCnbLoading,
    cnbError,
    setCnbError,
    cnbRefreshNonce,
    setCnbRefreshNonce,
    cnbSearchQuery,
    setCnbSearchQuery,
    cnbEmptyState,
    displayedCnbItems
  }
}
