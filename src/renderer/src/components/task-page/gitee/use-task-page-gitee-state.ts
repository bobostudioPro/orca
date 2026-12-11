import { useMemo, useState } from 'react'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { GiteeWorkItem } from '../../../../../shared/gitee/gitee-types'
import { getRepoBackedTaskEmptyState } from '../task-page-empty-state'
import type { GiteeTaskFilter, GiteeTaskViewKind } from '../task-page-localized-options'

export function useTaskPageGiteeState(selectedRepos: readonly Repo[]) {
  const [giteeView, setGiteeView] = useState<GiteeTaskViewKind>('prs')
  const [giteeFilter, setGiteeFilter] = useState<GiteeTaskFilter>('open')
  const [giteeItems, setGiteeItems] = useState<GiteeWorkItem[]>([])
  const [giteeListQueryKey, setGiteeListQueryKey] = useState<string | null>(null)
  const [giteeLoading, setGiteeLoading] = useState(false)
  const [giteeError, setGiteeError] = useState<string | null>(null)
  const [giteeRefreshNonce, setGiteeRefreshNonce] = useState(0)
  const [giteeSearchQuery, setGiteeSearchQuery] = useState('')
  const giteeEmptyState = useMemo(
    () =>
      getRepoBackedTaskEmptyState({
        provider: 'gitee',
        selectedRepoCount: selectedRepos.length,
        giteeView
      }),
    [giteeView, selectedRepos.length]
  )
  const displayedGiteeItems = useMemo(() => {
    const query = giteeSearchQuery.trim().toLowerCase()
    return giteeItems.filter((item) => {
      if (giteeView === 'prs' ? item.type !== 'pr' : item.type !== 'issue') {
        return false
      }
      return (
        !query ||
        item.title.toLowerCase().includes(query) ||
        String(item.number).toLowerCase().includes(query)
      )
    })
  }, [giteeItems, giteeSearchQuery, giteeView])
  return {
    giteeView,
    setGiteeView,
    giteeFilter,
    setGiteeFilter,
    giteeItems,
    setGiteeItems,
    giteeListQueryKey,
    setGiteeListQueryKey,
    giteeLoading,
    setGiteeLoading,
    giteeError,
    setGiteeError,
    giteeRefreshNonce,
    setGiteeRefreshNonce,
    giteeSearchQuery,
    setGiteeSearchQuery,
    giteeEmptyState,
    displayedGiteeItems
  }
}
