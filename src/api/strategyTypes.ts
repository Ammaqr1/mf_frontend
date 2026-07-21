import { apiRequest } from './client'
import type { StrategyType } from './types'

export type { StrategyType } from './types'

export function listStrategyTypes() {
  return apiRequest<StrategyType[]>('/api/v1/strategy-types', { method: 'GET' }, true)
}

export function getStrategyType(id: string) {
  return apiRequest<StrategyType>(`/api/v1/strategy-types/${id}`, { method: 'GET' }, true)
}

export function createStrategyType(name: string, type?: string) {
  return apiRequest<StrategyType>(
    '/api/v1/strategy-types',
    {
      method: 'POST',
      body: JSON.stringify({ name, type: type || undefined }),
    },
    true,
  )
}

export function updateStrategyType(
  id: string,
  payload: { name?: string; type?: string; is_active?: boolean },
) {
  return apiRequest<StrategyType>(
    `/api/v1/strategy-types/${id}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    true,
  )
}

export function deleteStrategyType(id: string) {
  return apiRequest<{ message: string }>(
    `/api/v1/strategy-types/${id}`,
    { method: 'DELETE' },
    true,
  )
}

export function setStrategyTypeAccounts(id: string, accountIds: string[]) {
  return apiRequest<StrategyType>(
    `/api/v1/strategy-types/${id}/accounts`,
    {
      method: 'PUT',
      body: JSON.stringify({ account_ids: accountIds }),
    },
    true,
  )
}
