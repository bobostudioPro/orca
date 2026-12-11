import type { TaskPageComposerActionsModel } from './use-task-page-composer-actions'
import '../github-item-dialog/load-item-details/work-item-details-cache'
import PullRequestPage from '@/components/pull-request-page/page/surface'
import GitHubItemDialog from '@/components/github-item-dialog/open-dialog/github-item-dialog'
import { useTranslate } from '@/i18n/use-translate'
import ProjectViewWrapper from '@/components/github-project/ProjectViewWrapper'
import { TaskPageGitHubList } from './github/listing/List'
import { TaskPageGitLabTodoList } from './gitlab/TodoList'
import { TaskPageGitLabItemList } from './gitlab/ItemList'
import { TaskPageGiteaItemList } from './gitea/ItemList'
import { TaskPageGiteeItemList } from './gitee/ItemList'
import { TaskPageCnbItemList } from './cnb/ItemList'
import { GiteaItemPage } from '@/components/gitea-item-page/GiteaItemPage'
import { CnbItemPage } from '@/components/cnb-item-page/CnbItemPage'
import { getWorkItemRepo } from '@/lib/work-items/work-item-repo-row'
import { TaskPageJiraContent } from './jira/Content'
export function TaskPageContent({
  model
}: {
  model: TaskPageComposerActionsModel
}): React.JSX.Element | null {
  const t = useTranslate()
  const {
    repoSelection,
    taskSource,
    githubMode,
    gitlabView,
    dialogInitialTab,
    dialogWorkItem,
    dialogRepoPath,
    dialogSourceContext,
    accountBackedTaskSourceHostId,
    setDialogWorkItem,
    handleDialogReviewRequestsChange,
    closeTaskDetailPage,
    handleUseWorkItem,
    handleOpenOrUseGiteaItem,
    handleOpenOrUseCnbItem,
    pageData,
    repos
  } = model
  const openGiteaWorkItem = pageData.openGiteaWorkItem
  const openCnbWorkItem = pageData.openCnbWorkItem
  return taskSource === 'cnb' && openCnbWorkItem ? (
    <CnbItemPage
      key={`${openCnbWorkItem.repoId ?? ''}:${openCnbWorkItem.type}:${openCnbWorkItem.number}`}
      workItem={openCnbWorkItem}
      repo={
        openCnbWorkItem.repoId
          ? (getWorkItemRepo(repos, {
              repoId: openCnbWorkItem.repoId,
              ...(openCnbWorkItem.repoHostId ? { repoHostId: openCnbWorkItem.repoHostId } : {})
            }) ?? null)
          : null
      }
      initialTab={pageData.openCnbInitialTab}
      onUse={(item) => {
        closeTaskDetailPage()
        handleOpenOrUseCnbItem(item)
      }}
      onClose={closeTaskDetailPage}
    />
  ) : taskSource === 'gitea' && openGiteaWorkItem ? (
    <GiteaItemPage
      key={`${openGiteaWorkItem.repoId ?? ''}:${openGiteaWorkItem.type}:${openGiteaWorkItem.number}`}
      workItem={openGiteaWorkItem}
      repo={
        openGiteaWorkItem.repoId
          ? (getWorkItemRepo(repos, {
              repoId: openGiteaWorkItem.repoId,
              ...(openGiteaWorkItem.repoHostId ? { repoHostId: openGiteaWorkItem.repoHostId } : {})
            }) ?? null)
          : null
      }
      initialTab={pageData.openGiteaInitialTab}
      onUse={(item) => {
        closeTaskDetailPage()
        handleOpenOrUseGiteaItem(item)
      }}
      onClose={closeTaskDetailPage}
    />
  ) : taskSource === 'github' && dialogWorkItem ? (
    dialogWorkItem.type === 'pr' ? (
      <PullRequestPage
        workItem={dialogWorkItem}
        initialTab={dialogInitialTab}
        repoPath={dialogRepoPath}
        repoId={dialogWorkItem.repoId}
        sourceContext={dialogSourceContext}
        backLabel={t('auto.components.TaskPage.backToPullRequests', 'Pull requests')}
        onUse={(item) => {
          setDialogWorkItem(null)
          handleUseWorkItem(item)
        }}
        onReviewRequestsChange={handleDialogReviewRequestsChange}
        onClose={closeTaskDetailPage}
      />
    ) : (
      <GitHubItemDialog
        workItem={dialogWorkItem}
        initialTab={dialogInitialTab}
        repoPath={dialogRepoPath}
        repoId={dialogWorkItem.repoId}
        sourceContext={dialogSourceContext}
        backLabel={t('auto.components.TaskPage.backToGitHubList', 'GitHub list')}
        onUse={(item) => {
          setDialogWorkItem(null)
          handleUseWorkItem(item)
        }}
        onReviewRequestsChange={handleDialogReviewRequestsChange}
        onClose={closeTaskDetailPage}
      />
    )
  ) : taskSource === 'github' && githubMode === 'project' ? (
    <div className="mt-3 flex min-h-0 min-w-0 max-h-full flex-col overflow-hidden rounded-md border border-border/50 bg-muted/50 shadow-sm">
      <ProjectViewWrapper
        selectedRepoIds={repoSelection}
        sourceHostId={accountBackedTaskSourceHostId}
      />
    </div>
  ) : taskSource === 'github' ? (
    // Join the table shell to the filter chrome without a doubled seam.
    <TaskPageGitHubList model={model} />
  ) : taskSource === 'gitlab' && gitlabView === 'todos' ? (
    <TaskPageGitLabTodoList model={model} />
  ) : taskSource === 'gitlab' ? (
    <TaskPageGitLabItemList model={model} />
  ) : taskSource === 'gitea' ? (
    <TaskPageGiteaItemList model={model} />
  ) : taskSource === 'gitee' ? (
    <TaskPageGiteeItemList model={model} />
  ) : taskSource === 'cnb' ? (
    <TaskPageCnbItemList model={model} />
  ) : (
    <TaskPageJiraContent model={model} />
  )
}
