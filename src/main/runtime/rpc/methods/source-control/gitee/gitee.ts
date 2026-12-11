import { defineMethod } from '../../../core'
import {
  GiteeAddPRCommentParams,
  GiteeCheckRunDetailsParams,
  GiteeConnectParams,
  GiteeListIssuesParams,
  GiteeListPRsParams,
  GiteeMergePRParams,
  GiteePRChecksParams,
  GiteePRFilesParams,
  GiteeUpdatePRParams,
  GiteeWorkItemDetailsParams
} from '../../../../../../shared/rpc-contract/source-control/gitee-params'
import {
  connectGitee,
  disconnectGitee,
  getGiteeConnectionStatus
} from '../../../../../gitee/credential-connection'
import { _resetPreflightCache } from '../../../../../preflight/agent-detection'

export const GITEE_METHODS = [
  defineMethod({
    name: 'gitee.workItemDetails',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteeWorkItemDetailsParams,
    handler: async (params, { runtime }) =>
      runtime.getGiteeRepoWorkItemDetails(
        params.repo,
        params.workItemNumber,
        params.headSha,
        params.type
      )
  }),
  defineMethod({
    name: 'gitee.listPRs',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteeListPRsParams,
    handler: async (params, { runtime }) =>
      runtime.listGiteeRepoPRs(params.repo, params.state, params.page, params.limit)
  }),
  defineMethod({
    name: 'gitee.listIssues',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteeListIssuesParams,
    handler: async (params, { runtime }) =>
      runtime.listGiteeRepoIssues(params.repo, params.state, params.page, params.limit)
  }),
  defineMethod({
    name: 'gitee.prChecks',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteePRChecksParams,
    handler: async (params, { runtime }) => runtime.getGiteeRepoPRChecks(params.repo, params.items)
  }),
  defineMethod({
    name: 'gitee.prFiles',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteePRFilesParams,
    handler: async (params, { runtime }) =>
      runtime.getGiteeRepoPRFiles(params.repo, params.prNumber)
  }),
  defineMethod({
    name: 'gitee.checkRunDetails',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteeCheckRunDetailsParams,
    handler: async (params, { runtime }) =>
      runtime.getGiteeRepoCheckRunDetails(params.repo, params.check)
  }),
  defineMethod({
    name: 'gitee.mergePR',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteeMergePRParams,
    handler: async (params, { runtime }) =>
      runtime.mergeGiteeRepoPR(params.repo, params.prNumber, params.method)
  }),
  defineMethod({
    name: 'gitee.updatePR',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteeUpdatePRParams,
    handler: async (params, { runtime }) =>
      runtime.updateGiteeRepoPR(params.repo, params.workItemNumber, params.updates)
  }),
  defineMethod({
    name: 'gitee.addPRComment',
    permission: 'workspace',
    share: 'not-shared',
    params: GiteeAddPRCommentParams,
    handler: async (params, { runtime }) =>
      runtime.addGiteeRepoPRComment(params.repo, params.workItemNumber, params.body, params.target)
  }),
  defineMethod({
    name: 'gitee.connect',
    permission: 'accounts-admin',
    share: 'not-shared',
    params: GiteeConnectParams,
    handler: async (params) => {
      const result = await connectGitee(params)
      if (result.ok) {
        _resetPreflightCache()
      }
      return result
    }
  }),
  defineMethod({
    name: 'gitee.disconnect',
    permission: 'accounts-admin',
    share: 'not-shared',
    params: null,
    handler: async () => {
      await disconnectGitee()
      _resetPreflightCache()
      return { ok: true as const }
    }
  }),
  defineMethod({
    name: 'gitee.status',
    permission: 'workspace',
    share: 'not-shared',
    params: null,
    // Metadata only: status never decrypts the secret or returns it.
    handler: async () => getGiteeConnectionStatus()
  })
]
