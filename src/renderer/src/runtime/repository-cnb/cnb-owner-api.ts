import { createRuntimeCnbApi, RuntimeCapabilityMissingError, type CnbApi } from './runtime-cnb-api'
import { callRuntimeRpc } from '../rpc/calls/runtime-rpc-call'
import {
  runtimeEnvironmentCapabilityProof,
  runtimeEnvironmentSupportsCapability
} from '../rpc/compatibility/runtime-capability-proof'
import {
  forgeCredentialTarget,
  type ForgeRepoSelector
} from '../source-control/forge/forge-credential-target'
import { CNB_HOSTED_REVIEW_RUNTIME_CAPABILITY } from '../../../../shared/source-control/runtime/source-control-runtime-capabilities'

const CNB_RPC_TIMEOUT_MS = 30_000

/** The `cnb` API on the machine that holds the repo's CNB credentials. */
export function cnbApiFor(selector: ForgeRepoSelector): CnbApi {
  let target: ReturnType<typeof forgeCredentialTarget>
  try {
    target = forgeCredentialTarget(selector)
  } catch (error) {
    // Why: callers chain `.then`/`await`; an unknown owner must reject, not throw synchronously.
    return createRuntimeCnbApi({
      call: () => Promise.reject(error),
      supportsCapability: () => Promise.resolve(false)
    })
  }
  if (target.kind !== 'environment') {
    return window.api.cnb
  }
  const environmentId = target.environmentId
  return createRuntimeCnbApi({
    call: async (method, params, options) => {
      if (options?.requiredCapability) {
        const proof = await runtimeEnvironmentCapabilityProof(
          environmentId,
          options.requiredCapability
        )
        if (!proof.supported) {
          throw new RuntimeCapabilityMissingError()
        }
        return callRuntimeRpc(target, method, params, {
          timeoutMs: CNB_RPC_TIMEOUT_MS,
          expectedEnvironmentPairingRevision: proof.pairingRevision,
          expectedEnvironmentRuntimeId: proof.runtimeId
        })
      }
      return callRuntimeRpc(target, method, params, { timeoutMs: CNB_RPC_TIMEOUT_MS })
    },
    supportsCapability: (capability) =>
      runtimeEnvironmentSupportsCapability(environmentId, capability)
  })
}

export { CNB_HOSTED_REVIEW_RUNTIME_CAPABILITY, RuntimeCapabilityMissingError }
