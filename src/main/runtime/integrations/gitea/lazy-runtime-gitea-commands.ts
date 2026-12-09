import type { RuntimeGiteaCommands, RuntimeGiteaCommandsDeps } from './runtime-gitea-commands'

type GiteaSurface = Pick<RuntimeGiteaCommands, Exclude<keyof RuntimeGiteaCommands, 'constructor'>>

export class LazyRuntimeGiteaCommands implements GiteaSurface {
  private instancePromise: Promise<RuntimeGiteaCommands> | null = null

  constructor(private readonly deps: RuntimeGiteaCommandsDeps) {}

  private load(): Promise<RuntimeGiteaCommands> {
    return (this.instancePromise ??= import('./runtime-gitea-commands')
      .then(({ RuntimeGiteaCommands: Ctor }) => new Ctor(this.deps))
      .catch((error: unknown) => {
        // A transient import failure must not pin every later call to the same rejection.
        this.instancePromise = null
        throw error
      }))
  }

  getGiteaRepoWorkItemDetails: GiteaSurface['getGiteaRepoWorkItemDetails'] = async (...args) =>
    (await this.load()).getGiteaRepoWorkItemDetails(...args)

  listGiteaRepoPRs: GiteaSurface['listGiteaRepoPRs'] = async (...args) =>
    (await this.load()).listGiteaRepoPRs(...args)

  listGiteaRepoIssues: GiteaSurface['listGiteaRepoIssues'] = async (...args) =>
    (await this.load()).listGiteaRepoIssues(...args)

  getGiteaRepoPRChecks: GiteaSurface['getGiteaRepoPRChecks'] = async (...args) =>
    (await this.load()).getGiteaRepoPRChecks(...args)

  getGiteaRepoPRFiles: GiteaSurface['getGiteaRepoPRFiles'] = async (...args) =>
    (await this.load()).getGiteaRepoPRFiles(...args)

  mergeGiteaRepoPR: GiteaSurface['mergeGiteaRepoPR'] = async (...args) =>
    (await this.load()).mergeGiteaRepoPR(...args)

  updateGiteaRepoPR: GiteaSurface['updateGiteaRepoPR'] = async (...args) =>
    (await this.load()).updateGiteaRepoPR(...args)

  addGiteaRepoPRComment: GiteaSurface['addGiteaRepoPRComment'] = async (...args) =>
    (await this.load()).addGiteaRepoPRComment(...args)
}
