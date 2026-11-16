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
  return apiRequest<User>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function fetchMe() {
  return apiRequest<User>('/api/v1/auth/me', {
    method: 'GET',
  })
}

export function refreshSession() {
  return apiRequest<User>('/api/v1/auth/refresh', {
    method: 'POST',
  })
}

export function logout() {
  return apiRequest<void>('/api/v1/auth/logout', {
    method: 'POST',
  })
}

export function verifyEmail(token: string) {
  return apiRequest<User>('/api/v1/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
  })
}

export function resendVerificationEmail() {
  return apiRequest<{ message: string }>('/api/v1/auth/resend-verification', {
    method: 'POST',
    body: JSON.stringify({}),
  })
}
