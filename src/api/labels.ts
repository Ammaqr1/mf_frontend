import { apiRequest } from './client'

export type Label = { id: string; name: string; color: string; created_at?: string | null }

export function listLabels() {
  return apiRequest<Label[]>('/api/v1/labels', { method: 'GET' }, true)
}

export function createLabel(name: string, color: string) {
  return apiRequest<Label>(
    '/api/v1/labels',
    { method: 'POST', body: JSON.stringify({ name, color }) },
    true,
  )
}

export function deleteLabel(id: string) {
  return apiRequest<void>(`/api/v1/labels/${id}`, { method: 'DELETE' }, true)
}

// Replace the caller's labels on an investor.
export function setInvestorLabels(investorId: string, labelIds: string[]) {
  return apiRequest<Label[]>(
    `/api/v1/users/${investorId}/labels`,
    { method: 'PUT', body: JSON.stringify({ label_ids: labelIds }) },
    true,
  )
}
