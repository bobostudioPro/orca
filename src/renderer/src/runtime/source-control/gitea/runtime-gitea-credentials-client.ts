import type {
  GiteaConnectArgs,
  GiteaConnectResult,
  GiteaConnectionStatus
} from '../../../../../shared/gitea/gitea-credentials'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { GITEA_HOSTED_REVIEW_RUNTIME_CAPABILITY } from '../../../../../shared/source-control/runtime/source-control-runtime-capabilities'
import { translate } from '../../../i18n/i18n'
import { callRuntimeRpc } from '../../rpc/calls/runtime-rpc-call'
import { runtimeEnvironmentSupportsCapability } from '../../rpc/compatibility/runtime-capability-proof'
import { RuntimeRpcCallError } from '../../rpc/calls/runtime-rpc-result'

const CONNECT_TIMEOUT_MS = 30_000
const STATUS_TIMEOUT_MS = 15_000

/** The selected server predates Gitea credential RPCs; nothing was saved anywhere. */
export class GiteaCredentialsHostOutdatedError extends Error {
  constructor() {
    super(
      translate(
        'auto.runtime.gitea.credentialsNeedNewerServer',
        'Update the remote Orca server to save Gitea / Forgejo credentials there.'
      )
    )
    this.name = 'GiteaCredentialsHostOutdatedError'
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
      GITEA_HOSTED_REVIEW_RUNTIME_CAPABILITY
    ))
  ) {
    throw new GiteaCredentialsHostOutdatedError()
  }
  try {
    return await callRuntimeRpc<TResult>({ kind: 'environment', environmentId }, method, params, {
      timeoutMs
    })
  } catch (error) {
    if (error instanceof RuntimeRpcCallError && error.code === 'method_not_found') {
      throw new GiteaCredentialsHostOutdatedError()
    }
    throw error
  }
}

export function giteaCredentialStatus(target: RuntimeClientTarget): Promise<GiteaConnectionStatus> {
  return target.kind === 'environment'
    ? callHost(target.environmentId, 'gitea.status', undefined, STATUS_TIMEOUT_MS)
    : window.api.gitea.status()
}

export function giteaConnect(
  target: RuntimeClientTarget,
  args: GiteaConnectArgs
): Promise<GiteaConnectResult> {
  return target.kind === 'environment'
    ? callHost(target.environmentId, 'gitea.connect', args, CONNECT_TIMEOUT_MS)
    : window.api.gitea.connect(args)
}

export async function giteaDisconnect(target: RuntimeClientTarget): Promise<void> {
  if (target.kind === 'environment') {
    await callHost(target.environmentId, 'gitea.disconnect', undefined, STATUS_TIMEOUT_MS)
    return
  }
  await window.api.gitea.disconnect()
}
