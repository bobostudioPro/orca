import { registerLazyIpcHandleGroup } from '../lazy-ipc-handle-group'
import type { Store } from '../../persistence/loading-store/store'

const GITEE_IPC_CHANNELS = [
  'gitee:workItemDetails',
  'gitee:listPRs',
  'gitee:listIssues',
  'gitee:prChecks',
  'gitee:prFiles',
  'gitee:checkRunDetails',
  'gitee:mergePR',
  'gitee:updatePR',
  'gitee:addPRComment',
  'gitee:connect',
  'gitee:disconnect',
  'gitee:status'
] as const

export function registerLazyGiteeHandlers(store: Store): void {
  registerLazyIpcHandleGroup(GITEE_IPC_CHANNELS, async (ipc) => {
    const { registerGiteeHandlers } = await import('./gitee')
    registerGiteeHandlers(store, ipc)
  })
}
