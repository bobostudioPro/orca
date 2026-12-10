import { useEffect, useRef } from 'react'
import { cnbApiFor } from '@/runtime/repository-cnb/cnb-owner-api'
import { mapSettledWithConcurrency } from '../../../../../shared/concurrency/map-with-concurrency'
import { getRepoExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type { CnbPRCheckSummary, CnbWorkItem } from '../../../../../shared/cnb/cnb-types'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { getTaskPageRepoSourceContext } from '../../../lib/work-items/task-repo-source-context'
import type { TaskPageProviderMetadataModel } from '../use-task-page-provider-metadata'

const MAX_HYDRATED_ROWS = 30
const REPO_CONCURRENCY = 2
const EMPTY_CHECK_SUMMARIES: CnbPRCheckSummary[] = []

type CnbCheckHydrationInput = Pick<
  TaskPageProviderMetadataModel,
  'cnbView' | 'cnbItems' | 'cnbListQueryKey' | 'cnbRefreshNonce' | 'selectedRepos' | 'setCnbItems'
>

function cnbCheckSelector(repo: Repo) {
  return {
    repoPath: repo.path,
    repoId: repo.id,
    sourceContext: getTaskPageRepoSourceContext(repo, 'cnb'),
    repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
  }
}

/** One batched checks read per repo; failures leave the row's checks pill neutral. */
export function useTaskPageCnbCheckHydration<Model extends CnbCheckHydrationInput>(
  model: Model
): Model {
  const { cnbView, cnbItems, cnbListQueryKey, cnbRefreshNonce, selectedRepos, setCnbItems } = model
  const attemptedKeyRef = useRef('')

  useEffect(() => {
    if (cnbView !== 'prs' || cnbItems.length === 0) {
      // Why reset: a view switch clears the rows, and returning must hydrate them again.
      attemptedKeyRef.current = ''
      return
    }
    const key = `${cnbListQueryKey}:${cnbRefreshNonce}`
    if (attemptedKeyRef.current === key) {
      return
    }
    const candidates = cnbItems
      .filter(
        (item): item is CnbWorkItem & { repoId: string; headSha: string } =>
          item.type === 'pr' && !item.checksSummary && Boolean(item.repoId) && Boolean(item.headSha)
      )
      .slice(0, MAX_HYDRATED_ROWS)
    if (candidates.length === 0) {
      return
    }
    attemptedKeyRef.current = key
    const byRepo = new Map<string, { repo: Repo; items: typeof candidates }>()
    for (const item of candidates) {
      const repo = selectedRepos.find((entry) => entry.id === item.repoId)
      if (!repo) {
        continue
      }
      const bucket = byRepo.get(repo.id) ?? { repo, items: [] }
      bucket.items.push(item)
      byRepo.set(repo.id, bucket)
    }
    if (byRepo.size === 0) {
      return
    }
    void mapSettledWithConcurrency(
      [...byRepo.values()],
      REPO_CONCURRENCY,
      async ({ repo, items }) => {
        const selector = cnbCheckSelector(repo)
        try {
          const summaries = await cnbApiFor(selector).prChecks({
            ...selector,
            items: items.map((item) => ({ number: item.number, headSha: item.headSha }))
          })
          return { repoId: repo.id, summaries }
        } catch {
          return { repoId: repo.id, summaries: EMPTY_CHECK_SUMMARIES }
        }
      }
    ).then((results) => {
      const patches = new Map<string, CnbPRCheckSummary>()
      for (const result of results) {
        if (result.status !== 'fulfilled') {
          continue
        }
        for (const summary of result.value.summaries) {
          patches.set(`${result.value.repoId}:${summary.number}`, summary)
        }
      }
      if (patches.size === 0) {
        return
      }
      setCnbItems((current) =>
        current.map((item) => {
          if (item.type !== 'pr' || !item.repoId) {
            return item
          }
          const patch = patches.get(`${item.repoId}:${item.number}`)
          return patch?.checksSummary ? { ...item, checksSummary: patch.checksSummary } : item
        })
      )
    })
  }, [cnbView, cnbItems, cnbListQueryKey, cnbRefreshNonce, selectedRepos, setCnbItems])

  return model
}
