import type { PreloadApi } from '../../../../preload/api-types'
import type { RuntimeCapability } from '../../../../shared/remote-runtime/protocol/protocol-version'
import {
  GITEE_HOSTED_REVIEW_RUNTIME_CAPABILITY,
  GITEE_TASK_LIST_RUNTIME_CAPABILITY
} from '../../../../shared/source-control/runtime/source-control-runtime-capabilities'
import { mapRepoPathArg } from '../source-control/forge/runtime-repo-selector-params'

export type GiteeApi = NonNullable<PreloadApi['gitee']>

type GiteeApiResult<K extends keyof GiteeApi> = Awaited<ReturnType<GiteeApi[K]>>

/** Thrown by a transport whose runtime answered that it lacks a call's required capability. */
export class RuntimeCapabilityMissingError extends Error {}

export const GITEE_RPC_METHODS = {
  workItemDetails: 'gitee.workItemDetails',
  listPRs: 'gitee.listPRs',
  listIssues: 'gitee.listIssues',
  prChecks: 'gitee.prChecks',
  prFiles: 'gitee.prFiles',
  checkRunDetails: 'gitee.checkRunDetails',
  mergePR: 'gitee.mergePR',
  updatePR: 'gitee.updatePR',
  addPRComment: 'gitee.addPRComment',
  connect: 'gitee.connect',
  disconnect: 'gitee.disconnect',
  status: 'gitee.status'
} as const

export type GiteeRuntimeMethod = (typeof GITEE_RPC_METHODS)[keyof typeof GITEE_RPC_METHODS]

export type RuntimeGiteeTransport = {
  // A required capability is checked on the same runtime that then serves the call.
  call: <Result>(
    method: GiteeRuntimeMethod,
    params?: unknown,
    options?: { requiredCapability?: RuntimeCapability }
  ) => Promise<Result>
  supportsCapability: (capability: RuntimeCapability) => Promise<boolean>
}

/** The `gitee` API spoken over runtime RPC to the server that owns the repo. */
export function createRuntimeGiteeApi(transport: RuntimeGiteeTransport): GiteeApi {
  const route = <Result>(method: GiteeRuntimeMethod, args?: unknown): Promise<Result> =>
    transport.call<Result>(method, mapRepoPathArg(args), {
      requiredCapability: GITEE_HOSTED_REVIEW_RUNTIME_CAPABILITY
    })
  const taskListRoute = <Result>(method: GiteeRuntimeMethod, args?: unknown): Promise<Result> =>
    transport.call<Result>(method, mapRepoPathArg(args), {
      requiredCapability: GITEE_TASK_LIST_RUNTIME_CAPABILITY
    })

  return {
    workItemDetails: (args) =>
      route<GiteeApiResult<'workItemDetails'>>(GITEE_RPC_METHODS.workItemDetails, args),
    listPRs: (args) => taskListRoute<GiteeApiResult<'listPRs'>>(GITEE_RPC_METHODS.listPRs, args),
    listIssues: (args) =>
      taskListRoute<GiteeApiResult<'listIssues'>>(GITEE_RPC_METHODS.listIssues, args),
    prChecks: (args) => taskListRoute<GiteeApiResult<'prChecks'>>(GITEE_RPC_METHODS.prChecks, args),
    prFiles: (args) => route<GiteeApiResult<'prFiles'>>(GITEE_RPC_METHODS.prFiles, args),
    checkRunDetails: (args) =>
      route<GiteeApiResult<'checkRunDetails'>>(GITEE_RPC_METHODS.checkRunDetails, args),
    mergePR: (args) => route<GiteeApiResult<'mergePR'>>(GITEE_RPC_METHODS.mergePR, args),
    updatePR: (args) => route<GiteeApiResult<'updatePR'>>(GITEE_RPC_METHODS.updatePR, args),
    addPRComment: (args) =>
      route<GiteeApiResult<'addPRComment'>>(GITEE_RPC_METHODS.addPRComment, args),
    connect: (args) => route<GiteeApiResult<'connect'>>(GITEE_RPC_METHODS.connect, args),
    disconnect: () => route<GiteeApiResult<'disconnect'>>(GITEE_RPC_METHODS.disconnect),
    status: () => route<GiteeApiResult<'status'>>(GITEE_RPC_METHODS.status)
  } satisfies GiteeApi
}
