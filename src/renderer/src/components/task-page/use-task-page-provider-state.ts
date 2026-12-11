import type { TaskPageSourceAvailabilityModel } from './use-task-page-source-availability'
import { useRef, useState, useEffect, useMemo } from 'react'
import { resolveVisibleTaskProvider } from '../../../../shared/work-items/task-providers'
import type {
  GitLabTaskFilter,
  GitLabIssueFilter,
  GiteaTaskFilter,
  GiteaTaskViewKind
} from '@/components/task-page/task-page-localized-options'
import type {
  GitLabMRInvolvement,
  GitLabWorkItem,
  GitLabTodo
} from '../../../../shared/gitlab/gitlab-types'
import type { GiteaWorkItem } from '../../../../shared/gitea/gitea-types'
import { useTaskPageCnbState } from './cnb/use-task-page-cnb-state'
import { useTaskPageGiteeState } from './gitee/use-task-page-gitee-state'
import { getRepoBackedTaskEmptyState } from './task-page-empty-state'
import { isGitLabIssueFilter, isGitLabMRFilter } from './task-page-source-context'
export function useTaskPageProviderState(model: TaskPageSourceAvailabilityModel) {
  const {
    settings,
    pageData,
    selectedRepos,
    visibleTaskProviders,
    preferredTaskSource,
    taskSource,
    setTaskSource
  } = model
  const taskSourceManuallyChangedRef = useRef(false)
  const lastPageTaskSourceRef = useRef(pageData.taskSource)
  const taskResumeAppliedRef = useRef(false)
  const githubSearchPersistReadyRef = useRef(false)
  const linearSearchPersistReadyRef = useRef(false)
  const linearViewPersistReadyRef = useRef(false)
  const jiraSearchPersistReadyRef = useRef(false)
  const [taskResumeApplied, setTaskResumeApplied] = useState(false)

  // Sidebar source clicks change pageData after mount; synchronize beyond useState’s initial value.
  useEffect(() => {
    const pageTaskSourceChanged = lastPageTaskSourceRef.current !== pageData.taskSource
    lastPageTaskSourceRef.current = pageData.taskSource
    if (pageData.taskSource) {
      if (pageTaskSourceChanged) {
        taskSourceManuallyChangedRef.current = false
      } else if (taskSourceManuallyChangedRef.current) {
        return
      }
      setTaskSource(resolveVisibleTaskProvider(pageData.taskSource, visibleTaskProviders))
    }
  }, [pageData.taskSource, visibleTaskProviders, setTaskSource])
  useEffect(() => {
    if (taskSourceManuallyChangedRef.current) {
      return
    }
    // Why: GitLab/Linear availability hydrates after mount; restore the saved default once its provider check proves it can be shown.
    if (visibleTaskProviders.includes(preferredTaskSource) && taskSource !== preferredTaskSource) {
      setTaskSource(preferredTaskSource)
    }
  }, [preferredTaskSource, taskSource, visibleTaskProviders, setTaskSource])
  useEffect(() => {
    if (!visibleTaskProviders.includes(taskSource)) {
      setTaskSource(resolveVisibleTaskProvider(settings?.defaultTaskSource, visibleTaskProviders))
    }
  }, [settings?.defaultTaskSource, taskSource, visibleTaskProviders, setTaskSource])

  const projectModeVisible = taskSource === 'github'
  const [githubMode, setGithubMode] = useState<'items' | 'project'>('items')

  // Like Linear, fetch GitLab directly for the primary repo without GitHub’s workItemsCache/aggregation path.
  const [gitlabFilter, setGitlabFilter] = useState<GitLabTaskFilter | GitLabIssueFilter>('opened')
  const [gitlabMRInvolvement, setGitlabMRInvolvement] = useState<GitLabMRInvolvement | null>(null)
  const [gitlabItems, setGitlabItems] = useState<GitLabWorkItem[]>([])
  const [gitlabListQueryKey, setGitlabListQueryKey] = useState<string | null>(null)
  const [gitlabLoading, setGitlabLoading] = useState(false)
  const [gitlabError, setGitlabError] = useState<string | null>(null)
  const [gitlabRefreshNonce, setGitlabRefreshNonce] = useState(0)
  const gitlabDialogItem = pageData.openGitLabWorkItem ?? null

  const [gitlabView, setGitlabView] = useState<'issues' | 'mrs' | 'todos'>('mrs')
  const [gitlabTodos, setGitlabTodos] = useState<GitLabTodo[]>([])
  const [gitlabTodosLoading, setGitlabTodosLoading] = useState(false)
  const gitlabEmptyState = useMemo(
    () =>
      getRepoBackedTaskEmptyState({
        provider: 'gitlab',
        selectedRepoCount: selectedRepos.length,
        gitlabView
      }),
    [gitlabView, selectedRepos.length]
  )
  const gitlabFilterIsValid =
    gitlabView === 'issues'
      ? isGitLabIssueFilter(gitlabFilter)
      : gitlabView === 'mrs'
        ? isGitLabMRFilter(gitlabFilter)
        : true
  const activeGitlabFilter = gitlabFilterIsValid ? gitlabFilter : 'opened'
  // Why: Issues and MRs expose different filter sets; repair before commit so fetch effects never run glab with a stale filter from the other view.
  if (!gitlabFilterIsValid) {
    setGitlabFilter('opened')
  }
  const displayedGitLabItems = useMemo(() => {
    if (gitlabView === 'issues') {
      return gitlabItems.filter((item) => item.type === 'issue')
    }
    if (gitlabView === 'mrs') {
      return gitlabItems.filter((item) => item.type === 'mr')
    }
    return gitlabItems
  }, [gitlabItems, gitlabView])

  const [giteaView, setGiteaView] = useState<GiteaTaskViewKind>('prs')
  const [giteaFilter, setGiteaFilter] = useState<GiteaTaskFilter>('open')
  const [giteaItems, setGiteaItems] = useState<GiteaWorkItem[]>([])
  const [giteaListQueryKey, setGiteaListQueryKey] = useState<string | null>(null)
  const [giteaLoading, setGiteaLoading] = useState(false)
  const [giteaError, setGiteaError] = useState<string | null>(null)
  const [giteaRefreshNonce, setGiteaRefreshNonce] = useState(0)
  const [giteaSearchQuery, setGiteaSearchQuery] = useState('')
  const giteaEmptyState = useMemo(
    () =>
      getRepoBackedTaskEmptyState({
        provider: 'gitea',
        selectedRepoCount: selectedRepos.length,
        giteaView
      }),
    [giteaView, selectedRepos.length]
  )
  const displayedGiteaItems = useMemo(() => {
    const query = giteaSearchQuery.trim().toLowerCase()
    return giteaItems.filter((item) => {
      if (giteaView === 'prs' ? item.type !== 'pr' : item.type !== 'issue') {
        return false
      }
      return (
        !query || item.title.toLowerCase().includes(query) || String(item.number).includes(query)
      )
    })
  }, [giteaItems, giteaSearchQuery, giteaView])
  const cnbState = useTaskPageCnbState(selectedRepos)
  const giteeState = useTaskPageGiteeState(selectedRepos)

  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: every added field is assigned below before the model is returned.
  const nextModel = model as typeof model & {
    taskSourceManuallyChangedRef: typeof taskSourceManuallyChangedRef
    lastPageTaskSourceRef: typeof lastPageTaskSourceRef
    taskResumeAppliedRef: typeof taskResumeAppliedRef
    githubSearchPersistReadyRef: typeof githubSearchPersistReadyRef
    linearSearchPersistReadyRef: typeof linearSearchPersistReadyRef
    linearViewPersistReadyRef: typeof linearViewPersistReadyRef
    jiraSearchPersistReadyRef: typeof jiraSearchPersistReadyRef
    taskResumeApplied: typeof taskResumeApplied
    setTaskResumeApplied: typeof setTaskResumeApplied
    projectModeVisible: typeof projectModeVisible
    githubMode: typeof githubMode
    setGithubMode: typeof setGithubMode
    gitlabFilter: typeof gitlabFilter
    setGitlabFilter: typeof setGitlabFilter
    gitlabMRInvolvement: typeof gitlabMRInvolvement
    setGitlabMRInvolvement: typeof setGitlabMRInvolvement
    gitlabItems: typeof gitlabItems
    setGitlabItems: typeof setGitlabItems
    gitlabListQueryKey: typeof gitlabListQueryKey
    setGitlabListQueryKey: typeof setGitlabListQueryKey
    gitlabLoading: typeof gitlabLoading
    setGitlabLoading: typeof setGitlabLoading
    gitlabError: typeof gitlabError
    setGitlabError: typeof setGitlabError
    gitlabRefreshNonce: typeof gitlabRefreshNonce
    setGitlabRefreshNonce: typeof setGitlabRefreshNonce
    giteaView: typeof giteaView
    setGiteaView: typeof setGiteaView
    giteaFilter: typeof giteaFilter
    setGiteaFilter: typeof setGiteaFilter
    giteaItems: typeof giteaItems
    setGiteaItems: typeof setGiteaItems
    giteaListQueryKey: typeof giteaListQueryKey
    setGiteaListQueryKey: typeof setGiteaListQueryKey
    giteaLoading: typeof giteaLoading
    setGiteaLoading: typeof setGiteaLoading
    giteaError: typeof giteaError
    setGiteaError: typeof setGiteaError
    giteaRefreshNonce: typeof giteaRefreshNonce
    setGiteaRefreshNonce: typeof setGiteaRefreshNonce
    giteaSearchQuery: typeof giteaSearchQuery
    setGiteaSearchQuery: typeof setGiteaSearchQuery
    giteaEmptyState: typeof giteaEmptyState
    displayedGiteaItems: typeof displayedGiteaItems
    gitlabDialogItem: typeof gitlabDialogItem
    gitlabView: typeof gitlabView
    setGitlabView: typeof setGitlabView
    gitlabTodos: typeof gitlabTodos
    setGitlabTodos: typeof setGitlabTodos
    gitlabTodosLoading: typeof gitlabTodosLoading
    setGitlabTodosLoading: typeof setGitlabTodosLoading
    gitlabEmptyState: typeof gitlabEmptyState
    gitlabFilterIsValid: typeof gitlabFilterIsValid
    activeGitlabFilter: typeof activeGitlabFilter
    displayedGitLabItems: typeof displayedGitLabItems
  } & ReturnType<typeof useTaskPageCnbState> &
    ReturnType<typeof useTaskPageGiteeState>
  nextModel.taskSourceManuallyChangedRef = taskSourceManuallyChangedRef
  nextModel.lastPageTaskSourceRef = lastPageTaskSourceRef
  nextModel.taskResumeAppliedRef = taskResumeAppliedRef
  nextModel.githubSearchPersistReadyRef = githubSearchPersistReadyRef
  nextModel.linearSearchPersistReadyRef = linearSearchPersistReadyRef
  nextModel.linearViewPersistReadyRef = linearViewPersistReadyRef
  nextModel.jiraSearchPersistReadyRef = jiraSearchPersistReadyRef
  nextModel.taskResumeApplied = taskResumeApplied
  nextModel.setTaskResumeApplied = setTaskResumeApplied
  nextModel.projectModeVisible = projectModeVisible
  nextModel.githubMode = githubMode
  nextModel.setGithubMode = setGithubMode
  nextModel.gitlabFilter = gitlabFilter
  nextModel.setGitlabFilter = setGitlabFilter
  nextModel.gitlabMRInvolvement = gitlabMRInvolvement
  nextModel.setGitlabMRInvolvement = setGitlabMRInvolvement
  nextModel.gitlabItems = gitlabItems
  nextModel.setGitlabItems = setGitlabItems
  nextModel.gitlabListQueryKey = gitlabListQueryKey
  nextModel.setGitlabListQueryKey = setGitlabListQueryKey
  nextModel.gitlabLoading = gitlabLoading
  nextModel.setGitlabLoading = setGitlabLoading
  nextModel.gitlabError = gitlabError
  nextModel.setGitlabError = setGitlabError
  nextModel.gitlabRefreshNonce = gitlabRefreshNonce
  nextModel.setGitlabRefreshNonce = setGitlabRefreshNonce
  nextModel.gitlabDialogItem = gitlabDialogItem
  nextModel.gitlabView = gitlabView
  nextModel.setGitlabView = setGitlabView
  nextModel.gitlabTodos = gitlabTodos
  nextModel.setGitlabTodos = setGitlabTodos
  nextModel.gitlabTodosLoading = gitlabTodosLoading
  nextModel.setGitlabTodosLoading = setGitlabTodosLoading
  nextModel.gitlabEmptyState = gitlabEmptyState
  nextModel.gitlabFilterIsValid = gitlabFilterIsValid
  nextModel.activeGitlabFilter = activeGitlabFilter
  nextModel.displayedGitLabItems = displayedGitLabItems
  Object.assign(nextModel, {
    giteaView,
    setGiteaView,
    giteaFilter,
    setGiteaFilter,
    giteaItems,
    setGiteaItems,
    giteaListQueryKey,
    setGiteaListQueryKey,
    giteaLoading,
    setGiteaLoading,
    giteaError,
    setGiteaError,
    giteaRefreshNonce,
    setGiteaRefreshNonce,
    giteaSearchQuery,
    setGiteaSearchQuery,
    giteaEmptyState,
    displayedGiteaItems
  })
  Object.assign(nextModel, cnbState)
  Object.assign(nextModel, giteeState)
  return nextModel
}
export type TaskPageProviderStateModel = ReturnType<typeof useTaskPageProviderState>
