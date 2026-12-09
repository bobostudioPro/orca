import { describe, expect, it } from 'vitest'
import { classifyGiteaApiError, GiteaApiError } from './api-mutation'

describe('classifyGiteaApiError', () => {
  it('maps HTTP statuses to actionable mutation failures', () => {
    expect(classifyGiteaApiError(new GiteaApiError(401, '')).errorCode).toBe('auth_required')
    expect(classifyGiteaApiError(new GiteaApiError(403, '')).errorCode).toBe('forbidden')
    expect(classifyGiteaApiError(new GiteaApiError(404, '')).errorCode).toBe('not_found')
    expect(classifyGiteaApiError(new GiteaApiError(405, 'blocked')).errorCode).toBe('not_mergeable')
    expect(classifyGiteaApiError(new GiteaApiError(409, '')).errorCode).toBe('conflict')
    expect(classifyGiteaApiError(new GiteaApiError(422, 'bad')).errorCode).toBe('validation')
    expect(classifyGiteaApiError(new GiteaApiError(0, 'socket closed')).errorCode).toBe(
      'unreachable'
    )
    expect(classifyGiteaApiError(new Error('socket closed')).errorCode).toBe('unreachable')
  })
})
