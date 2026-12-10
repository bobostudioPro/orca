import { useEffect, useRef } from 'react'
import { translate } from '@/i18n/i18n'
import { readIpcErrorDetail } from '@/runtime/errors/ipc-error'
import { knownUnreachableRuntimeHostError } from '@/runtime/hosts/connections/runtime-host-connection-state'
import { cnbApiFor } from '@/runtime/repository-cnb/cnb-owner-api'
import {
  CNB_RPC_METHODS,
  RuntimeCapabilityMissingError
} from '@/runtime/repository-cnb/runtime-cnb-api'
import { mapSettledWithConcurrency } from '../../../../../shared/concurrency/map-with-concurrency'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { getRepoExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type { CnbWorkItem } from '../../../../../shared/cnb/cnb-types'
import { CNB_TASK_LIST_UPDATE_REQUIRED_MESSAGE } from '../../../../../shared/source-control/runtime/source-control-runtime-capabilities'
import { getTaskPageRepoSourceContext } from '../../../lib/work-items/task-repo-source-context'
import type { TaskPageProviderMetadataModel } from '../use-task-page-provider-metadata'

export const CNB_TASK_FETCH_CONCURRENCY = 6

const EMPTY_CNB_ITEMS: CnbWorkItem[] = []

export function cnbTaskListQueryKey(view: string, filter: string, reposKey: string): string {
  return JSON.stringify([view, filter, reposKey])
}

function cnbTaskRepoSelector(repo: Repo) {
  return {
    repoPath: repo.path,
    repoId: repo.id,
    sourceContext: getTaskPageRepoSourceContext(repo, 'cnb'),
    repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
  }
}

type CnbLoadingInput = Pick<
  TaskPageProviderMetadataModel,
  | 'selectedRepos'
  | 'selectedReposKey'
  | 'taskSource'
  | 'cnbView'
  | 'cnbFilter'
  | 'cnbRefreshNonce'
  | 'cnbItems'
  | 'cnbLoading'
  | 'cnbError'
  | 'displayedCnbItems'
  | 'cnbListQueryKey'
  | 'setCnbItems'
  | 'setCnbLoading'
  | 'setCnbError'
  | 'setCnbListQueryKey'
  | 'unreachableTaskSourceHostIds'
  | 'unreachableTaskSourceHostKey'
  | 'recheckUnreachableTaskSourceHosts'
>

export function useTaskPageCnbLoading<Model extends CnbLoadingInput>(model: Model): Model {
  const {
    selectedRepos,
    selectedReposKey,
    taskSource,
    cnbView,
    cnbFilter,
    cnbRefreshNonce,
    cnbListQueryKey,
    setCnbItems,
    setCnbLoading,
    setCnbError,
    setCnbListQueryKey,
    unreachableTaskSourceHostIds,
    unreachableTaskSourceHostKey,
    recheckUnreachableTaskSourceHosts
  } = model
  const currentListQueryKey = cnbTaskListQueryKey(cnbView, cnbFilter, selectedReposKey)
  const lastRefreshRef = useRef({ nonce: cnbRefreshNonce, query: '' })

  useEffect(() => {
    const query = `${cnbView}:${cnbFilter}`
    const userRefresh =
      cnbRefreshNonce !== lastRefreshRef.current.nonce && query === lastRefreshRef.current.query
    lastRefreshRef.current = { nonce: cnbRefreshNonce, query }
    if (taskSource !== 'cnb') {
      return
    }
    const eligibleRepos = selectedRepos
    if (eligibleRepos.length === 0) {
      setCnbItems([])
      setCnbListQueryKey(currentListQueryKey)
      setCnbLoading(false)
      setCnbError(null)
      return
    }
    let stale = false
    setCnbLoading(true)
    setCnbError(null)
    recheckUnreachableTaskSourceHosts(userRefresh ? { force: true } : undefined)
    const isOnUnreachableHost = (repo: Repo): boolean => {
      const hostId = getTaskPageRepoSourceContext(repo, 'cnb')?.hostId
      return hostId !== undefined && unreachableTaskSourceHostIds.has(hostId)
    }
    const fetchItems = async (repo: Repo) => {
      const selector = cnbTaskRepoSelector(repo)
      const api = cnbApiFor(selector)
      try {
        const result =
          cnbView === 'prs'
            ? await api.listPRs({ ...selector, state: cnbFilter, page: 1, limit: 50 })
            : await api.listIssues({ ...selector, state: cnbFilter, page: 1, limit: 50 })
        return {
          repo,
          items: result.items,
          error: result.error?.type === 'not_found' ? undefined : result.error
        }
      } catch (error) {
        if (error instanceof RuntimeCapabilityMissingError) {
          throw new Error(CNB_TASK_LIST_UPDATE_REQUIRED_MESSAGE)
        }
        throw error
      }
    }
    void mapSettledWithConcurrency(eligibleRepos, CNB_TASK_FETCH_CONCURRENCY, (repo) =>
      stale
        ? Promise.resolve({ repo, items: EMPTY_CNB_ITEMS, error: undefined })
        : isOnUnreachableHost(repo)
          ? Promise.reject(
              knownUnreachableRuntimeHostError(
                cnbView === 'prs' ? CNB_RPC_METHODS.listPRs : CNB_RPC_METHODS.listIssues
              )
            )
          : fetchItems(repo)
    )
      .then((results) => {
        if (stale) {
          return
        }
        const merged: CnbWorkItem[] = []
        const errs: string[] = []
        for (const result of results) {
          if (result.status !== 'fulfilled') {
            errs.push(
              readIpcErrorDetail(result.reason) ??
                translate(
                  'auto.components.TaskPage.cnbLoadFailed',
                  'Could not load CNB work items. Refresh to try again.'
                )
            )
            continue
          }
          const repoHostId = getRepoExecutionHostId(result.value.repo)
          for (const item of result.value.items) {
            merged.push({ ...item, repoId: result.value.repo.id, repoHostId })
          }
          if (result.value.error) {
            errs.push(result.value.error.message)
          }
        }
        merged.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
        setCnbItems(merged)
        setCnbListQueryKey(currentListQueryKey)
        if (errs.length > 0 && merged.length === 0) {
          setCnbError(errs[0])
        }
      })
      .finally(() => {
        if (!stale) {
          setCnbLoading(false)
        }
      })
    return () => {
      stale = true
    }
  }, [
    taskSource,
    cnbView,
    cnbFilter,
    cnbRefreshNonce,
    selectedRepos,
    selectedReposKey,
    unreachableTaskSourceHostIds,
    unreachableTaskSourceHostKey,
    currentListQueryKey,
    recheckUnreachableTaskSourceHosts,
    setCnbError,
    setCnbItems,
    setCnbLoading,
    setCnbListQueryKey
  ])

  if (cnbListQueryKey !== currentListQueryKey) {
    return {
      ...model,
      cnbItems: EMPTY_CNB_ITEMS,
      displayedCnbItems: EMPTY_CNB_ITEMS,
      cnbError: null,
      cnbLoading: true
    }
  }
  return model
}
