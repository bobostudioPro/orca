import type { PreloadApi } from '../../../../preload/api-types'
import type { RuntimeCapability } from '../../../../shared/remote-runtime/protocol/protocol-version'
import {
  CNB_HOSTED_REVIEW_RUNTIME_CAPABILITY,
  CNB_TASK_LIST_RUNTIME_CAPABILITY
} from '../../../../shared/source-control/runtime/source-control-runtime-capabilities'
import { mapRepoPathArg } from '../source-control/forge/runtime-repo-selector-params'

export type CnbApi = NonNullable<PreloadApi['cnb']>

type CnbApiResult<K extends keyof CnbApi> = Awaited<ReturnType<CnbApi[K]>>

/** Thrown by a transport whose runtime answered that it lacks a call's required capability. */
export class RuntimeCapabilityMissingError extends Error {}

export const CNB_RPC_METHODS = {
  workItemDetails: 'cnb.workItemDetails',
  listPRs: 'cnb.listPRs',
  listIssues: 'cnb.listIssues',
  prChecks: 'cnb.prChecks',
  prFiles: 'cnb.prFiles',
  mergePR: 'cnb.mergePR',
  updatePR: 'cnb.updatePR',
  addPRComment: 'cnb.addPRComment',
  connect: 'cnb.connect',
  disconnect: 'cnb.disconnect',
  status: 'cnb.status'
} as const

export type CnbRuntimeMethod = (typeof CNB_RPC_METHODS)[keyof typeof CNB_RPC_METHODS]

export type RuntimeCnbTransport = {
  // A required capability is checked on the same runtime that then serves the call.
  call: <Result>(
    method: CnbRuntimeMethod,
    params?: unknown,
    options?: { requiredCapability?: RuntimeCapability }
  ) => Promise<Result>
  supportsCapability: (capability: RuntimeCapability) => Promise<boolean>
}

/** The `cnb` API spoken over runtime RPC to the server that owns the repo. */
export function createRuntimeCnbApi(transport: RuntimeCnbTransport): CnbApi {
  const route = <Result>(method: CnbRuntimeMethod, args?: unknown): Promise<Result> =>
    transport.call<Result>(method, mapRepoPathArg(args), {
      requiredCapability: CNB_HOSTED_REVIEW_RUNTIME_CAPABILITY
    })
  const taskListRoute = <Result>(method: CnbRuntimeMethod, args?: unknown): Promise<Result> =>
    transport.call<Result>(method, mapRepoPathArg(args), {
      requiredCapability: CNB_TASK_LIST_RUNTIME_CAPABILITY
    })

  return {
    workItemDetails: (args) =>
      route<CnbApiResult<'workItemDetails'>>(CNB_RPC_METHODS.workItemDetails, args),
    listPRs: (args) => taskListRoute<CnbApiResult<'listPRs'>>(CNB_RPC_METHODS.listPRs, args),
    listIssues: (args) =>
      taskListRoute<CnbApiResult<'listIssues'>>(CNB_RPC_METHODS.listIssues, args),
    prChecks: (args) => taskListRoute<CnbApiResult<'prChecks'>>(CNB_RPC_METHODS.prChecks, args),
    prFiles: (args) => route<CnbApiResult<'prFiles'>>(CNB_RPC_METHODS.prFiles, args),
    mergePR: (args) => route<CnbApiResult<'mergePR'>>(CNB_RPC_METHODS.mergePR, args),
    updatePR: (args) => route<CnbApiResult<'updatePR'>>(CNB_RPC_METHODS.updatePR, args),
    addPRComment: (args) => route<CnbApiResult<'addPRComment'>>(CNB_RPC_METHODS.addPRComment, args),
    connect: (args) => route<CnbApiResult<'connect'>>(CNB_RPC_METHODS.connect, args),
    disconnect: () => route<CnbApiResult<'disconnect'>>(CNB_RPC_METHODS.disconnect),
    status: () => route<CnbApiResult<'status'>>(CNB_RPC_METHODS.status)
  } satisfies CnbApi
}
