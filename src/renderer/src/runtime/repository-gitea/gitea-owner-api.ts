import {
  createRuntimeGiteaApi,
  RuntimeCapabilityMissingError,
  type GiteaApi
} from './runtime-gitea-api'
import { callRuntimeRpc } from '../rpc/calls/runtime-rpc-call'
import {
  runtimeEnvironmentCapabilityProof,
  runtimeEnvironmentSupportsCapability
} from '../rpc/compatibility/runtime-capability-proof'
import {
  forgeCredentialTarget,
  type ForgeRepoSelector
} from '../source-control/forge/forge-credential-target'
import { GITEA_HOSTED_REVIEW_RUNTIME_CAPABILITY } from '../../../../shared/source-control/runtime/source-control-runtime-capabilities'

const GITEA_RPC_TIMEOUT_MS = 30_000

/** The `gitea` API on the machine that holds the repo's Gitea / Forgejo credentials. */
export function giteaApiFor(selector: ForgeRepoSelector): GiteaApi {
  let target: ReturnType<typeof forgeCredentialTarget>
  try {
    target = forgeCredentialTarget(selector)
  } catch (error) {
    // Why: callers chain `.then`/`await`; an unknown owner must reject, not throw synchronously.
    return createRuntimeGiteaApi({
      call: () => Promise.reject(error),
      supportsCapability: () => Promise.resolve(false)
    })
  }
  if (target.kind !== 'environment') {
    return window.api.gitea
  }
  const environmentId = target.environmentId
  return createRuntimeGiteaApi({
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
          timeoutMs: GITEA_RPC_TIMEOUT_MS,
          expectedEnvironmentPairingRevision: proof.pairingRevision,
          expectedEnvironmentRuntimeId: proof.runtimeId
        })
      }
      return callRuntimeRpc(target, method, params, { timeoutMs: GITEA_RPC_TIMEOUT_MS })
    },
    supportsCapability: (capability) =>
      runtimeEnvironmentSupportsCapability(environmentId, capability)
  })
}

export { GITEA_HOSTED_REVIEW_RUNTIME_CAPABILITY, RuntimeCapabilityMissingError }
