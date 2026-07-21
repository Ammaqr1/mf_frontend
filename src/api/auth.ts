import { apiRequest } from './client'
import type { AuthPayload, User } from './types'

export type { AuthPayload, User } from './types'

export function signup(name: string, email: string, password: string) {
  return apiRequest<AuthPayload>('/api/v1/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  })
}

export function login(email: string, password: string) {
  return apiRequest<AuthPayload>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function fetchMe(accessToken: string) {
  return apiRequest<User>('/api/v1/auth/me', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })
}
