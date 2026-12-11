import { useEffect, useRef } from 'react'
import { giteeApiFor } from '@/runtime/repository-gitee/gitee-owner-api'
import { mapSettledWithConcurrency } from '../../../../../shared/concurrency/map-with-concurrency'
import { getRepoExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type {
  GiteePRCheckSummary,
  GiteePullRequestWorkItem
} from '../../../../../shared/gitee/gitee-types'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { getTaskPageRepoSourceContext } from '../../../lib/work-items/task-repo-source-context'
import type { TaskPageProviderMetadataModel } from '../use-task-page-provider-metadata'

const MAX_HYDRATED_ROWS = 30
const REPO_CONCURRENCY = 2
const EMPTY_CHECK_SUMMARIES: GiteePRCheckSummary[] = []

type GiteeCheckHydrationInput = Pick<
  TaskPageProviderMetadataModel,
  | 'giteeView'
  | 'giteeItems'
  | 'giteeListQueryKey'
  | 'giteeRefreshNonce'
  | 'selectedRepos'
  | 'setGiteeItems'
>

function giteeCheckSelector(repo: Repo) {
  return {
    repoPath: repo.path,
    repoId: repo.id,
    sourceContext: getTaskPageRepoSourceContext(repo, 'gitee'),
    repoOwnerExecutionHostId: getRepoExecutionHostId(repo)
  }
}

/** One batched check-runs read per repo; failures leave the row's checks pill neutral. */
export function useTaskPageGiteeCheckHydration<Model extends GiteeCheckHydrationInput>(
  model: Model
): Model {
  const {
    giteeView,
    giteeItems,
    giteeListQueryKey,
    giteeRefreshNonce,
    selectedRepos,
    setGiteeItems
  } = model
  const attemptedKeyRef = useRef('')

  useEffect(() => {
    if (giteeView !== 'prs' || giteeItems.length === 0) {
      // Why reset: a view switch clears the rows, and returning must hydrate them again.
      attemptedKeyRef.current = ''
      return
    }
    const key = `${giteeListQueryKey}:${giteeRefreshNonce}`
    if (attemptedKeyRef.current === key) {
      return
    }
    const candidates = giteeItems
      .filter(
        (item): item is GiteePullRequestWorkItem & { repoId: string; headSha: string } =>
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
        const selector = giteeCheckSelector(repo)
        try {
          const summaries = await giteeApiFor(selector).prChecks({
            ...selector,
            items: items.map((item) => ({ number: item.number, headSha: item.headSha }))
          })
          return { repoId: repo.id, summaries }
        } catch {
          return { repoId: repo.id, summaries: EMPTY_CHECK_SUMMARIES }
        }
      }
    ).then((results) => {
      const patches = new Map<string, GiteePRCheckSummary>()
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
      setGiteeItems((current) =>
        current.map((item) => {
          if (item.type !== 'pr' || !item.repoId) {
            return item
          }
          const patch = patches.get(`${item.repoId}:${item.number}`)
          return patch?.checksSummary ? { ...item, checksSummary: patch.checksSummary } : item
        })
      )
    })
  }, [giteeView, giteeItems, giteeListQueryKey, giteeRefreshNonce, selectedRepos, setGiteeItems])

  return model
}
