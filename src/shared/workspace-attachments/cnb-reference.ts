export type CnbReferenceRoute = {
  type: 'pr' | 'issue'
  route: string
  number: string
}

export function isCnbHostname(hostname: string): boolean {
  return hostname === 'cnb.cool' || hostname === 'www.cnb.cool' || hostname.endsWith('.cnb.cool')
}

/** `/{repo}/-/pulls|issues/{n}` is CNB's route; only a CNB host or an explicit hint proves it. */
export function parseCnbReferenceRoute(
  url: URL,
  providerHint: string | null | undefined
): CnbReferenceRoute | null {
  const match = /^(\/.+)\/-\/(pulls|issues)\/(\d+)(?:\/.*)?$/.exec(url.pathname)
  if (!match || (providerHint !== 'cnb' && !isCnbHostname(url.hostname))) {
    return null
  }
  return {
    type: match[2] === 'pulls' ? 'pr' : 'issue',
    route: `${match[1]}/-/${match[2]}`,
    number: match[3]
  }
}
