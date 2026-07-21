import { apiRequest } from './client'
import type { Strategy } from './types'

export type { Strategy } from './types'

export type StrategyPayload = {
  name: string
  symbol: string
  type: 'buy' | 'sell'
  is_active?: boolean
  average_gain?: number | string
  take_profit?: number | string
  volume?: number | string
  volume_increment?: number | string
  volume_threshold?: number | string
  volume_base?: number | string
}

export function listStrategies(strategyTypeId: string) {
  return apiRequest<Strategy[]>(
    `/api/v1/strategy-types/${strategyTypeId}/strategies`,
    { method: 'GET' },
    true,
  )
}

export function createStrategy(strategyTypeId: string, payload: StrategyPayload) {
  return apiRequest<Strategy>(
    `/api/v1/strategy-types/${strategyTypeId}/strategies`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    true,
  )
}

export function updateStrategy(strategyId: string, payload: Partial<StrategyPayload>) {
  return apiRequest<Strategy>(
    `/api/v1/strategies/${strategyId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    true,
  )
}

export function deleteStrategy(strategyId: string) {
  return apiRequest<{ message: string }>(
    `/api/v1/strategies/${strategyId}`,
    { method: 'DELETE' },
    true,
  )
}
