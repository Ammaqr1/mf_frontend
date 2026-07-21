import { apiRequest } from './client'
import type { Account } from './types'

export type { Account } from './types'

export type AccountCreatePayload = {
  name: string
  broker: string
  login: string
  password: string
  server: string
}

export function listAccounts() {
  return apiRequest<Account[]>('/api/v1/accounts', { method: 'GET' }, true)
}

export function createAccount(payload: AccountCreatePayload) {
  return apiRequest<Account>(
    '/api/v1/accounts',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    true,
  )
}

export function updateAccount(
  id: string,
  payload: Partial<AccountCreatePayload> & { is_active?: boolean },
) {
  return apiRequest<Account>(
    `/api/v1/accounts/${id}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    true,
  )
}

export function deleteAccount(id: string) {
  return apiRequest<{ message: string }>(
    `/api/v1/accounts/${id}`,
    { method: 'DELETE' },
    true,
  )
}
