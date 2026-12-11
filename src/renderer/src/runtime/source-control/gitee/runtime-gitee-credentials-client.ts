import type {
  GiteeConnectArgs,
  GiteeConnectResult,
  GiteeConnectionStatus
} from '../../../../../shared/gitee/gitee-credentials'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { GITEE_HOSTED_REVIEW_RUNTIME_CAPABILITY } from '../../../../../shared/source-control/runtime/source-control-runtime-capabilities'
import { translate } from '../../../i18n/i18n'
import { callRuntimeRpc } from '../../rpc/calls/runtime-rpc-call'
import { runtimeEnvironmentSupportsCapability } from '../../rpc/compatibility/runtime-capability-proof'
import { RuntimeRpcCallError } from '../../rpc/calls/runtime-rpc-result'

const CONNECT_TIMEOUT_MS = 30_000
const STATUS_TIMEOUT_MS = 15_000

/** The selected server predates Gitee credential RPCs; nothing was saved anywhere. */
export class GiteeCredentialsHostOutdatedError extends Error {
  constructor() {
    super(
      translate(
        'auto.runtime.gitee.credentialsNeedNewerServer',
        'Update the remote Orca server to save Gitee credentials there.'
      )
    )
    this.name = 'GiteeCredentialsHostOutdatedError'
  }
}

async function callHost<TResult>(
  environmentId: string,
  method: string,
  params: unknown,
  timeoutMs: number
): Promise<TResult> {
  // Why never local on refusal: the credential belongs to the server whose preflight reads it.
  if (
    !(await runtimeEnvironmentSupportsCapability(
      environmentId,
      GITEE_HOSTED_REVIEW_RUNTIME_CAPABILITY
    ))
  ) {
    throw new GiteeCredentialsHostOutdatedError()
  }
  try {
    return await callRuntimeRpc<TResult>({ kind: 'environment', environmentId }, method, params, {
      timeoutMs
    })
  } catch (error) {
    if (error instanceof RuntimeRpcCallError && error.code === 'method_not_found') {
      throw new GiteeCredentialsHostOutdatedError()
    }
    throw error
  }
}

export function giteeCredentialStatus(target: RuntimeClientTarget): Promise<GiteeConnectionStatus> {
  return target.kind === 'environment'
    ? callHost(target.environmentId, 'gitee.status', undefined, STATUS_TIMEOUT_MS)
    : window.api.gitee.status()
}

export function giteeConnect(
  target: RuntimeClientTarget,
  args: GiteeConnectArgs
): Promise<GiteeConnectResult> {
  return target.kind === 'environment'
    ? callHost(target.environmentId, 'gitee.connect', args, CONNECT_TIMEOUT_MS)
    : window.api.gitee.connect(args)
}

export async function giteeDisconnect(target: RuntimeClientTarget): Promise<void> {
  if (target.kind === 'environment') {
    await callHost(target.environmentId, 'gitee.disconnect', undefined, STATUS_TIMEOUT_MS)
    return
  }
  await window.api.gitee.disconnect()
}
