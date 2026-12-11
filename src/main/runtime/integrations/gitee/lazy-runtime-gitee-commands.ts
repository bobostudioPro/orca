import type { RuntimeGiteeCommands, RuntimeGiteeCommandsDeps } from './runtime-gitee-commands'

type GiteeSurface = Pick<RuntimeGiteeCommands, Exclude<keyof RuntimeGiteeCommands, 'constructor'>>

export class LazyRuntimeGiteeCommands implements GiteeSurface {
  private instancePromise: Promise<RuntimeGiteeCommands> | null = null

  constructor(private readonly deps: RuntimeGiteeCommandsDeps) {}

  private load(): Promise<RuntimeGiteeCommands> {
    return (this.instancePromise ??= import('./runtime-gitee-commands')
      .then(({ RuntimeGiteeCommands: Ctor }) => new Ctor(this.deps))
      .catch((error: unknown) => {
        // A transient import failure must not pin every later call to the same rejection.
        this.instancePromise = null
        throw error
      }))
  }

  getGiteeRepoWorkItemDetails: GiteeSurface['getGiteeRepoWorkItemDetails'] = async (...args) =>
    (await this.load()).getGiteeRepoWorkItemDetails(...args)

  listGiteeRepoPRs: GiteeSurface['listGiteeRepoPRs'] = async (...args) =>
    (await this.load()).listGiteeRepoPRs(...args)

  listGiteeRepoIssues: GiteeSurface['listGiteeRepoIssues'] = async (...args) =>
    (await this.load()).listGiteeRepoIssues(...args)

  getGiteeRepoPRChecks: GiteeSurface['getGiteeRepoPRChecks'] = async (...args) =>
    (await this.load()).getGiteeRepoPRChecks(...args)

  getGiteeRepoPRFiles: GiteeSurface['getGiteeRepoPRFiles'] = async (...args) =>
    (await this.load()).getGiteeRepoPRFiles(...args)

  getGiteeRepoCheckRunDetails: GiteeSurface['getGiteeRepoCheckRunDetails'] = async (...args) =>
    (await this.load()).getGiteeRepoCheckRunDetails(...args)

  mergeGiteeRepoPR: GiteeSurface['mergeGiteeRepoPR'] = async (...args) =>
    (await this.load()).mergeGiteeRepoPR(...args)

  updateGiteeRepoPR: GiteeSurface['updateGiteeRepoPR'] = async (...args) =>
    (await this.load()).updateGiteeRepoPR(...args)

  addGiteeRepoPRComment: GiteeSurface['addGiteeRepoPRComment'] = async (...args) =>
    (await this.load()).addGiteeRepoPRComment(...args)
}
