import {
  createRuntimeGiteeApi,
  RuntimeCapabilityMissingError,
  type GiteeApi
} from './runtime-gitee-api'
import { callRuntimeRpc } from '../rpc/calls/runtime-rpc-call'
import {
  runtimeEnvironmentCapabilityProof,
  runtimeEnvironmentSupportsCapability
} from '../rpc/compatibility/runtime-capability-proof'
import {
  forgeCredentialTarget,
  type ForgeRepoSelector
} from '../source-control/forge/forge-credential-target'
import { GITEE_HOSTED_REVIEW_RUNTIME_CAPABILITY } from '../../../../shared/source-control/runtime/source-control-runtime-capabilities'

const GITEE_RPC_TIMEOUT_MS = 30_000

/** The `gitee` API on the machine that holds the repo's Gitee credentials. */
export function giteeApiFor(selector: ForgeRepoSelector): GiteeApi {
  let target: ReturnType<typeof forgeCredentialTarget>
  try {
    target = forgeCredentialTarget(selector)
  } catch (error) {
    // Why: callers chain `.then`/`await`; an unknown owner must reject, not throw synchronously.
    return createRuntimeGiteeApi({
      call: () => Promise.reject(error),
      supportsCapability: () => Promise.resolve(false)
    })
  }
  if (target.kind !== 'environment') {
    return window.api.gitee
  }
  const environmentId = target.environmentId
  return createRuntimeGiteeApi({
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
          timeoutMs: GITEE_RPC_TIMEOUT_MS,
          expectedEnvironmentPairingRevision: proof.pairingRevision,
          expectedEnvironmentRuntimeId: proof.runtimeId
        })
      }
      return callRuntimeRpc(target, method, params, { timeoutMs: GITEE_RPC_TIMEOUT_MS })
    },
    supportsCapability: (capability) =>
      runtimeEnvironmentSupportsCapability(environmentId, capability)
  })
}

export { GITEE_HOSTED_REVIEW_RUNTIME_CAPABILITY, RuntimeCapabilityMissingError }
