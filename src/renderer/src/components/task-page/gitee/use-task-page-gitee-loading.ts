import { useEffect, useRef } from 'react'
import { translate } from '@/i18n/i18n'
import { readIpcErrorDetail } from '@/runtime/errors/ipc-error'
import { knownUnreachableRuntimeHostError } from '@/runtime/hosts/connections/runtime-host-connection-state'
import { giteeApiFor } from '@/runtime/repository-gitee/gitee-owner-api'
import {
  GITEE_RPC_METHODS,
  RuntimeCapabilityMissingError
} from '@/runtime/repository-gitee/runtime-gitee-api'
import { mapSettledWithConcurrency } from '../../../../../shared/concurrency/map-with-concurrency'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { getRepoExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type { GiteeWorkItem } from '../../../../../shared/gitee/gitee-types'
import { GITEE_TASK_LIST_UPDATE_REQUIRED_MESSAGE } from '../../../../../shared/source-control/runtime/source-control-runtime-capabilities'
import { getTaskPageRepoSourceContext } from '../../../lib/work-items/task-repo-source-context'
import type { TaskPageProviderMetadataModel } from '../use-task-page-provider-metadata'

export const GITEE_TASK_FETCH_CONCURRENCY = 6

const EMPTY_GITEE_ITEMS: GiteeWorkItem[] = []

export function giteeTaskListQueryKey(view: string, filter: string, reposKey: string): string {
  return JSON.stringify([view, filter, reposKey])
}

function giteeTaskRepoSelector(repo: Repo) {
  return {
    repoPath: repo.path,
    repoId: repo.id,
    sourceContext: getTaskPageRepoSourceContext(repo, 'gitee'),
    repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
  }
}

type GiteeLoadingInput = Pick<
  TaskPageProviderMetadataModel,
  | 'selectedRepos'
  | 'selectedReposKey'
  | 'taskSource'
  | 'giteeView'
  | 'giteeFilter'
  | 'giteeRefreshNonce'
  | 'giteeItems'
  | 'giteeLoading'
  | 'giteeError'
  | 'displayedGiteeItems'
  | 'giteeListQueryKey'
  | 'setGiteeItems'
  | 'setGiteeLoading'
  | 'setGiteeError'
  | 'setGiteeListQueryKey'
  | 'unreachableTaskSourceHostIds'
  | 'unreachableTaskSourceHostKey'
  | 'recheckUnreachableTaskSourceHosts'
>

export function useTaskPageGiteeLoading<Model extends GiteeLoadingInput>(model: Model): Model {
  const {
    selectedRepos,
    selectedReposKey,
    taskSource,
    giteeView,
    giteeFilter,
    giteeRefreshNonce,
    giteeListQueryKey,
    setGiteeItems,
    setGiteeLoading,
    setGiteeError,
    setGiteeListQueryKey,
    unreachableTaskSourceHostIds,
    unreachableTaskSourceHostKey,
    recheckUnreachableTaskSourceHosts
  } = model
  const currentListQueryKey = giteeTaskListQueryKey(giteeView, giteeFilter, selectedReposKey)
  const lastRefreshRef = useRef({ nonce: giteeRefreshNonce, query: '' })

  useEffect(() => {
    const query = `${giteeView}:${giteeFilter}`
    const userRefresh =
      giteeRefreshNonce !== lastRefreshRef.current.nonce && query === lastRefreshRef.current.query
    lastRefreshRef.current = { nonce: giteeRefreshNonce, query }
    if (taskSource !== 'gitee') {
      return
    }
    const eligibleRepos = selectedRepos
    if (eligibleRepos.length === 0) {
      setGiteeItems([])
      setGiteeListQueryKey(currentListQueryKey)
      setGiteeLoading(false)
      setGiteeError(null)
      return
    }
    let stale = false
    setGiteeLoading(true)
    setGiteeError(null)
    recheckUnreachableTaskSourceHosts(userRefresh ? { force: true } : undefined)
    const isOnUnreachableHost = (repo: Repo): boolean => {
      const hostId = getTaskPageRepoSourceContext(repo, 'gitee')?.hostId
      return hostId !== undefined && unreachableTaskSourceHostIds.has(hostId)
    }
    const fetchItems = async (repo: Repo) => {
      const selector = giteeTaskRepoSelector(repo)
      const api = giteeApiFor(selector)
      try {
        const result =
          giteeView === 'prs'
            ? await api.listPRs({ ...selector, state: giteeFilter, page: 1, limit: 50 })
            : await api.listIssues({ ...selector, state: giteeFilter, page: 1, limit: 50 })
        return {
          repo,
          items: result.items,
          error: result.error?.type === 'not_found' ? undefined : result.error
        }
      } catch (error) {
        if (error instanceof RuntimeCapabilityMissingError) {
          throw new Error(GITEE_TASK_LIST_UPDATE_REQUIRED_MESSAGE)
        }
        throw error
      }
    }
    void mapSettledWithConcurrency(eligibleRepos, GITEE_TASK_FETCH_CONCURRENCY, (repo) =>
      stale
        ? Promise.resolve({ repo, items: EMPTY_GITEE_ITEMS, error: undefined })
        : isOnUnreachableHost(repo)
          ? Promise.reject(
              knownUnreachableRuntimeHostError(
                giteeView === 'prs' ? GITEE_RPC_METHODS.listPRs : GITEE_RPC_METHODS.listIssues
              )
            )
          : fetchItems(repo)
    )
      .then((results) => {
        if (stale) {
          return
        }
        const merged: GiteeWorkItem[] = []
        const errs: string[] = []
        for (const result of results) {
          if (result.status !== 'fulfilled') {
            errs.push(
              readIpcErrorDetail(result.reason) ??
                translate(
                  'auto.components.TaskPage.giteeLoadFailed',
                  'Could not load Gitee work items. Refresh to try again.'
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
        setGiteeItems(merged)
        setGiteeListQueryKey(currentListQueryKey)
        if (errs.length > 0 && merged.length === 0) {
          setGiteeError(errs[0])
        }
      })
      .finally(() => {
        if (!stale) {
          setGiteeLoading(false)
        }
      })
    return () => {
      stale = true
    }
  }, [
    taskSource,
    giteeView,
    giteeFilter,
    giteeRefreshNonce,
    selectedRepos,
    selectedReposKey,
    unreachableTaskSourceHostIds,
    unreachableTaskSourceHostKey,
    currentListQueryKey,
    recheckUnreachableTaskSourceHosts,
    setGiteeError,
    setGiteeItems,
    setGiteeLoading,
    setGiteeListQueryKey
  ])

  if (giteeListQueryKey !== currentListQueryKey) {
    return {
      ...model,
      giteeItems: EMPTY_GITEE_ITEMS,
      displayedGiteeItems: EMPTY_GITEE_ITEMS,
      giteeError: null,
      giteeLoading: true
    }
  }
  return model
}
