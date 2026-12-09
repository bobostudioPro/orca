import { describe, expect, it } from 'vitest'
import { isGiteaDraftTitle, stripGiteaDraftPrefix } from './gitea-draft'

describe('gitea draft title prefixes', () => {
  it('strips the prefixes Gitea and Forgejo use to mark a draft', () => {
    expect(stripGiteaDraftPrefix('WIP: Fix the thing')).toBe('Fix the thing')
    expect(stripGiteaDraftPrefix('[WIP] Fix the thing')).toBe('Fix the thing')
    expect(stripGiteaDraftPrefix('Draft: Fix the thing')).toBe('Fix the thing')
    expect(stripGiteaDraftPrefix('[draft] Fix the thing')).toBe('Fix the thing')
    expect(stripGiteaDraftPrefix('Fix the thing')).toBe('Fix the thing')
  })

  it('reports whether a title is still a draft', () => {
    expect(isGiteaDraftTitle('wip: Fix')).toBe(true)
    expect(isGiteaDraftTitle('Fix')).toBe(false)
  })
})
