import { useEffect, useRef } from 'react'
import { translate } from '@/i18n/i18n'
import { readIpcErrorDetail } from '@/runtime/errors/ipc-error'
import { knownUnreachableRuntimeHostError } from '@/runtime/hosts/connections/runtime-host-connection-state'
import { giteaApiFor } from '@/runtime/repository-gitea/gitea-owner-api'
import {
  GITEA_RPC_METHODS,
  RuntimeCapabilityMissingError
} from '@/runtime/repository-gitea/runtime-gitea-api'
import { mapSettledWithConcurrency } from '../../../../../shared/concurrency/map-with-concurrency'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { getRepoExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type { GiteaWorkItem } from '../../../../../shared/gitea/gitea-types'
import { GITEA_TASK_LIST_UPDATE_REQUIRED_MESSAGE } from '../../../../../shared/source-control/runtime/source-control-runtime-capabilities'
import { getTaskPageRepoSourceContext } from '../../../lib/work-items/task-repo-source-context'
import type { TaskPageProviderMetadataModel } from '../use-task-page-provider-metadata'

export const GITEA_TASK_FETCH_CONCURRENCY = 6

const EMPTY_GITEA_ITEMS: GiteaWorkItem[] = []

export function giteaTaskListQueryKey(view: string, filter: string, reposKey: string): string {
  return JSON.stringify([view, filter, reposKey])
}

function giteaTaskRepoSelector(repo: Repo) {
  return {
    repoPath: repo.path,
    repoId: repo.id,
    sourceContext: getTaskPageRepoSourceContext(repo, 'gitea'),
    repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
  }
}

type GiteaLoadingInput = Pick<
  TaskPageProviderMetadataModel,
  | 'selectedRepos'
  | 'selectedReposKey'
  | 'taskSource'
  | 'giteaView'
  | 'giteaFilter'
  | 'giteaRefreshNonce'
  | 'giteaItems'
  | 'giteaLoading'
  | 'giteaError'
  | 'displayedGiteaItems'
  | 'giteaListQueryKey'
  | 'setGiteaItems'
  | 'setGiteaLoading'
  | 'setGiteaError'
  | 'setGiteaListQueryKey'
  | 'unreachableTaskSourceHostIds'
  | 'unreachableTaskSourceHostKey'
  | 'recheckUnreachableTaskSourceHosts'
>

export function useTaskPageGiteaLoading<Model extends GiteaLoadingInput>(model: Model): Model {
  const {
    selectedRepos,
    selectedReposKey,
    taskSource,
    giteaView,
    giteaFilter,
    giteaRefreshNonce,
    giteaListQueryKey,
    setGiteaItems,
    setGiteaLoading,
    setGiteaError,
    setGiteaListQueryKey,
    unreachableTaskSourceHostIds,
    unreachableTaskSourceHostKey,
    recheckUnreachableTaskSourceHosts
  } = model
  const currentListQueryKey = giteaTaskListQueryKey(giteaView, giteaFilter, selectedReposKey)
  const lastRefreshRef = useRef({ nonce: giteaRefreshNonce, query: '' })

  useEffect(() => {
    const query = `${giteaView}:${giteaFilter}`
    const userRefresh =
      giteaRefreshNonce !== lastRefreshRef.current.nonce && query === lastRefreshRef.current.query
    lastRefreshRef.current = { nonce: giteaRefreshNonce, query }
    if (taskSource !== 'gitea') {
      return
    }
    const eligibleRepos = selectedRepos
    if (eligibleRepos.length === 0) {
      setGiteaItems([])
      setGiteaListQueryKey(currentListQueryKey)
      setGiteaLoading(false)
      setGiteaError(null)
      return
    }
    let stale = false
    setGiteaLoading(true)
    setGiteaError(null)
    recheckUnreachableTaskSourceHosts(userRefresh ? { force: true } : undefined)
    const isOnUnreachableHost = (repo: Repo): boolean => {
      const hostId = getTaskPageRepoSourceContext(repo, 'gitea')?.hostId
      return hostId !== undefined && unreachableTaskSourceHostIds.has(hostId)
    }
    const fetchItems = async (repo: Repo) => {
      const selector = giteaTaskRepoSelector(repo)
      const api = giteaApiFor(selector)
      try {
        const result =
          giteaView === 'prs'
            ? await api.listPRs({ ...selector, state: giteaFilter, page: 1, limit: 50 })
            : await api.listIssues({ ...selector, state: giteaFilter, page: 1, limit: 50 })
        return {
          repo,
          items: result.items,
          error: result.error?.type === 'not_found' ? undefined : result.error
        }
      } catch (error) {
        if (error instanceof RuntimeCapabilityMissingError) {
          throw new Error(GITEA_TASK_LIST_UPDATE_REQUIRED_MESSAGE)
        }
        throw error
      }
    }
    void mapSettledWithConcurrency(eligibleRepos, GITEA_TASK_FETCH_CONCURRENCY, (repo) =>
      stale
        ? Promise.resolve({ repo, items: EMPTY_GITEA_ITEMS, error: undefined })
        : isOnUnreachableHost(repo)
          ? Promise.reject(
              knownUnreachableRuntimeHostError(
                giteaView === 'prs' ? GITEA_RPC_METHODS.listPRs : GITEA_RPC_METHODS.listIssues
              )
            )
          : fetchItems(repo)
    )
      .then((results) => {
        if (stale) {
          return
        }
        const merged: GiteaWorkItem[] = []
        const errs: string[] = []
        for (const result of results) {
          if (result.status !== 'fulfilled') {
            errs.push(
              readIpcErrorDetail(result.reason) ??
                translate(
                  'auto.components.TaskPage.giteaLoadFailed',
                  'Could not load Gitea / Forgejo work items. Refresh to try again.'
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
        setGiteaItems(merged)
        setGiteaListQueryKey(currentListQueryKey)
        if (errs.length > 0 && merged.length === 0) {
          setGiteaError(errs[0])
        }
      })
      .finally(() => {
        if (!stale) {
          setGiteaLoading(false)
        }
      })
    return () => {
      stale = true
    }
  }, [
    taskSource,
    giteaView,
    giteaFilter,
    giteaRefreshNonce,
    selectedRepos,
    selectedReposKey,
    unreachableTaskSourceHostIds,
    unreachableTaskSourceHostKey,
    currentListQueryKey,
    recheckUnreachableTaskSourceHosts,
    setGiteaError,
    setGiteaItems,
    setGiteaLoading,
    setGiteaListQueryKey
  ])

  if (giteaListQueryKey !== currentListQueryKey) {
    return {
      ...model,
      giteaItems: EMPTY_GITEA_ITEMS,
      displayedGiteaItems: EMPTY_GITEA_ITEMS,
      giteaError: null,
      giteaLoading: true
    }
  }
  return model
}
