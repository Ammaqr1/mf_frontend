import { apiRequest } from './client'
import type { Page } from '@/components/Pagination'

export type Account = {
  id: string
  name: string
  email: string
  email_verified: boolean
  is_admin: boolean
  is_banned: boolean
  created_at: string | null
}

export function listAccounts(page = 1, perPage = 10) {
  return apiRequest<Page<Account>>(
    `/api/v1/admin/accounts?page=${page}&per_page=${perPage}`,
    { method: 'GET' },
  )
}

export function updateAccount(
  id: string,
  changes: { is_admin?: boolean; is_banned?: boolean; email_verified?: boolean },
) {
  return apiRequest<Account>(`/api/v1/admin/accounts/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  })
}

export function setAdmin(id: string, is_admin: boolean) {
  return updateAccount(id, { is_admin })
}

export type AdminSettings = { require_approval: boolean }

export function getSettings() {
  return apiRequest<AdminSettings>('/api/v1/admin/settings', { method: 'GET' })
}

export function saveSettings(settings: AdminSettings) {
  return apiRequest<AdminSettings>('/api/v1/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  })
}
