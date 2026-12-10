import { registerLazyIpcHandleGroup } from '../lazy-ipc-handle-group'
import type { Store } from '../../persistence/loading-store/store'

const CNB_IPC_CHANNELS = [
  'cnb:workItemDetails',
  'cnb:listPRs',
  'cnb:listIssues',
  'cnb:prChecks',
  'cnb:prFiles',
  'cnb:mergePR',
  'cnb:updatePR',
  'cnb:addPRComment',
  'cnb:connect',
  'cnb:disconnect',
  'cnb:status'
] as const

export function registerLazyCnbHandlers(store: Store): void {
  registerLazyIpcHandleGroup(CNB_IPC_CHANNELS, async (ipc) => {
    const { registerCnbHandlers } = await import('./cnb')
    registerCnbHandlers(store, ipc)
  })
}
