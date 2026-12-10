import { registerLazyIpcHandleGroup } from '../lazy-ipc-handle-group'
import type { Store } from '../../persistence/loading-store/store'

const GITEA_IPC_CHANNELS = [
  'gitea:workItemDetails',
  'gitea:listPRs',
  'gitea:listIssues',
  'gitea:prChecks',
  'gitea:prFiles',
  'gitea:mergePR',
  'gitea:updatePR',
  'gitea:addPRComment',
  'gitea:connect',
  'gitea:disconnect',
  'gitea:status'
] as const

export function registerLazyGiteaHandlers(store: Store): void {
  registerLazyIpcHandleGroup(GITEA_IPC_CHANNELS, async (ipc) => {
    const { registerGiteaHandlers } = await import('./gitea')
    registerGiteaHandlers(store, ipc)
  })
}
