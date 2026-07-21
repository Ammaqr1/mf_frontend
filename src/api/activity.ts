import { apiRequest } from './client'
import type { ActivityPageResult } from './types'

export type { ActivityCycle, ActivityOrder, ActivityPageResult } from './types'

export function listActivity(page = 1, perPage = 10) {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
  })
  return apiRequest<ActivityPageResult>(
    `/api/v1/activity?${params}`,
    { method: 'GET' },
    true,
  )
}
