import type {
  CnbConnectArgs,
  CnbConnectResult,
  CnbConnectionStatus
} from '../../../../../shared/cnb/cnb-credentials'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { CNB_HOSTED_REVIEW_RUNTIME_CAPABILITY } from '../../../../../shared/source-control/runtime/source-control-runtime-capabilities'
import { translate } from '../../../i18n/i18n'
import { callRuntimeRpc } from '../../rpc/calls/runtime-rpc-call'
import { runtimeEnvironmentSupportsCapability } from '../../rpc/compatibility/runtime-capability-proof'
import { RuntimeRpcCallError } from '../../rpc/calls/runtime-rpc-result'

const CONNECT_TIMEOUT_MS = 30_000
const STATUS_TIMEOUT_MS = 15_000

/** The selected server predates Cnb credential RPCs; nothing was saved anywhere. */
export class CnbCredentialsHostOutdatedError extends Error {
  constructor() {
    super(
      translate(
        'auto.runtime.cnb.credentialsNeedNewerServer',
        'Update the remote Orca server to save CNB credentials there.'
      )
    )
    this.name = 'CnbCredentialsHostOutdatedError'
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
      CNB_HOSTED_REVIEW_RUNTIME_CAPABILITY
    ))
  ) {
    throw new CnbCredentialsHostOutdatedError()
  }
  try {
    return await callRuntimeRpc<TResult>({ kind: 'environment', environmentId }, method, params, {
      timeoutMs
    })
  } catch (error) {
    if (error instanceof RuntimeRpcCallError && error.code === 'method_not_found') {
      throw new CnbCredentialsHostOutdatedError()
    }
    throw error
  }
}

export function cnbCredentialStatus(target: RuntimeClientTarget): Promise<CnbConnectionStatus> {
  return target.kind === 'environment'
    ? callHost(target.environmentId, 'cnb.status', undefined, STATUS_TIMEOUT_MS)
    : window.api.cnb.status()
}

export function cnbConnect(
  target: RuntimeClientTarget,
  args: CnbConnectArgs
): Promise<CnbConnectResult> {
  return target.kind === 'environment'
    ? callHost(target.environmentId, 'cnb.connect', args, CONNECT_TIMEOUT_MS)
    : window.api.cnb.connect(args)
}

export async function cnbDisconnect(target: RuntimeClientTarget): Promise<void> {
  if (target.kind === 'environment') {
    await callHost(target.environmentId, 'cnb.disconnect', undefined, STATUS_TIMEOUT_MS)
    return
  }
  await window.api.cnb.disconnect()
}
