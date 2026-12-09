const DRAFT_PREFIX = /^\s*(?:wip:|\[wip\]|draft:|\[draft\])\s*/i

export function isGiteaDraftTitle(title: string): boolean {
  return DRAFT_PREFIX.test(title)
}

/** Gitea/Forgejo mark a draft by title prefix; marking ready removes only that prefix. */
export function stripGiteaDraftPrefix(title: string): string {
  return title.replace(DRAFT_PREFIX, '').trim()
}
