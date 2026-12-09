import { defineMethod } from '../../../core'
import {
  GiteaAddPRCommentParams,
  GiteaConnectParams,
  GiteaListIssuesParams,
  GiteaListPRsParams,
  GiteaMergePRParams,
  GiteaPRChecksParams,
  GiteaPRFilesParams,
  GiteaUpdatePRParams,
  GiteaWorkItemDetailsParams
} from '../../../../../../shared/rpc-contract/source-control/gitea-params'
import {
  connectGitea,
  disconnectGitea,
  getGiteaConnectionStatus
} from '../../../../../gitea/credential-connection'
import { _resetPreflightCache } from '../../../../../preflight/agent-detection'

export const GITEA_METHODS = [
  defineMethod({
    name: 'gitea.workItemDetails',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteaWorkItemDetailsParams,
    handler: async (params, { runtime }) =>
      runtime.getGiteaRepoWorkItemDetails(params.repo, params.prNumber, params.headSha, params.type)
  }),
  defineMethod({
    name: 'gitea.listPRs',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteaListPRsParams,
    handler: async (params, { runtime }) =>
      runtime.listGiteaRepoPRs(params.repo, params.state, params.page, params.limit)
  }),
  defineMethod({
    name: 'gitea.listIssues',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteaListIssuesParams,
    handler: async (params, { runtime }) =>
      runtime.listGiteaRepoIssues(params.repo, params.state, params.page, params.limit)
  }),
  defineMethod({
    name: 'gitea.prChecks',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteaPRChecksParams,
    handler: async (params, { runtime }) => runtime.getGiteaRepoPRChecks(params.repo, params.items)
  }),
  defineMethod({
    name: 'gitea.prFiles',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteaPRFilesParams,
    handler: async (params, { runtime }) =>
      runtime.getGiteaRepoPRFiles(params.repo, params.prNumber)
  }),
  defineMethod({
    name: 'gitea.mergePR',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteaMergePRParams,
    handler: async (params, { runtime }) =>
      runtime.mergeGiteaRepoPR(params.repo, params.prNumber, params.method)
  }),
  defineMethod({
    name: 'gitea.updatePR',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteaUpdatePRParams,
    handler: async (params, { runtime }) =>
      runtime.updateGiteaRepoPR(params.repo, params.prNumber, params.updates)
  }),
  defineMethod({
    name: 'gitea.addPRComment',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteaAddPRCommentParams,
    handler: async (params, { runtime }) =>
      runtime.addGiteaRepoPRComment(params.repo, params.prNumber, params.body)
  }),
  defineMethod({
    name: 'gitea.connect',
    permission: 'accounts-admin',
    share: 'not-shared',
    params: GiteaConnectParams,
    handler: async (params) => {
      const result = await connectGitea(params)
      if (result.ok) {
        _resetPreflightCache()
      }
      return result
    }
  }),
  defineMethod({
    name: 'gitea.disconnect',
    permission: 'accounts-admin',
    share: 'not-shared',
    params: null,
    handler: async () => {
      await disconnectGitea()
      _resetPreflightCache()
      return { ok: true as const }
    }
  }),
  defineMethod({
    name: 'gitea.status',
    permission: 'workspace',
    share: 'not-shared',
    params: null,
    // Metadata only: status never decrypts the secret or returns it.
    handler: async () => getGiteaConnectionStatus()
  })
]
