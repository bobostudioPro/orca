import type { PreloadApi } from '../../../../preload/api-types'
import type { RuntimeCapability } from '../../../../shared/remote-runtime/protocol/protocol-version'
import {
  GITEA_HOSTED_REVIEW_RUNTIME_CAPABILITY,
  GITEA_TASK_LIST_RUNTIME_CAPABILITY
} from '../../../../shared/source-control/runtime/source-control-runtime-capabilities'
import { mapRepoPathArg } from '../source-control/forge/runtime-repo-selector-params'

export type GiteaApi = NonNullable<PreloadApi['gitea']>

type GiteaApiResult<K extends keyof GiteaApi> = Awaited<ReturnType<GiteaApi[K]>>

/** Thrown by a transport whose runtime answered that it lacks a call's required capability. */
export class RuntimeCapabilityMissingError extends Error {}

export const GITEA_RPC_METHODS = {
  workItemDetails: 'gitea.workItemDetails',
  listPRs: 'gitea.listPRs',
  listIssues: 'gitea.listIssues',
  prChecks: 'gitea.prChecks',
  prFiles: 'gitea.prFiles',
  mergePR: 'gitea.mergePR',
  updatePR: 'gitea.updatePR',
  addPRComment: 'gitea.addPRComment',
  connect: 'gitea.connect',
  disconnect: 'gitea.disconnect',
  status: 'gitea.status'
} as const

export type GiteaRuntimeMethod = (typeof GITEA_RPC_METHODS)[keyof typeof GITEA_RPC_METHODS]

export type RuntimeGiteaTransport = {
  // A required capability is checked on the same runtime that then serves the call.
  call: <Result>(
    method: GiteaRuntimeMethod,
    params?: unknown,
    options?: { requiredCapability?: RuntimeCapability }
  ) => Promise<Result>
  supportsCapability: (capability: RuntimeCapability) => Promise<boolean>
}

/** The `gitea` API spoken over runtime RPC to the server that owns the repo. */
export function createRuntimeGiteaApi(transport: RuntimeGiteaTransport): GiteaApi {
  const route = <Result>(method: GiteaRuntimeMethod, args?: unknown): Promise<Result> =>
    transport.call<Result>(method, mapRepoPathArg(args), {
      requiredCapability: GITEA_HOSTED_REVIEW_RUNTIME_CAPABILITY
    })
  const taskListRoute = <Result>(method: GiteaRuntimeMethod, args?: unknown): Promise<Result> =>
    transport.call<Result>(method, mapRepoPathArg(args), {
      requiredCapability: GITEA_TASK_LIST_RUNTIME_CAPABILITY
    })

  return {
    workItemDetails: (args) =>
      route<GiteaApiResult<'workItemDetails'>>(GITEA_RPC_METHODS.workItemDetails, args),
    listPRs: (args) => taskListRoute<GiteaApiResult<'listPRs'>>(GITEA_RPC_METHODS.listPRs, args),
    listIssues: (args) =>
      taskListRoute<GiteaApiResult<'listIssues'>>(GITEA_RPC_METHODS.listIssues, args),
    prChecks: (args) => taskListRoute<GiteaApiResult<'prChecks'>>(GITEA_RPC_METHODS.prChecks, args),
    prFiles: (args) => route<GiteaApiResult<'prFiles'>>(GITEA_RPC_METHODS.prFiles, args),
    mergePR: (args) => route<GiteaApiResult<'mergePR'>>(GITEA_RPC_METHODS.mergePR, args),
    updatePR: (args) => route<GiteaApiResult<'updatePR'>>(GITEA_RPC_METHODS.updatePR, args),
    addPRComment: (args) =>
      route<GiteaApiResult<'addPRComment'>>(GITEA_RPC_METHODS.addPRComment, args),
    connect: (args) => route<GiteaApiResult<'connect'>>(GITEA_RPC_METHODS.connect, args),
    disconnect: () => route<GiteaApiResult<'disconnect'>>(GITEA_RPC_METHODS.disconnect),
    status: () => route<GiteaApiResult<'status'>>(GITEA_RPC_METHODS.status)
  } satisfies GiteaApi
}
