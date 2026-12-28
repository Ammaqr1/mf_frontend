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

export type AiModel = {
  id: string
  name: string
  input: number | null // USD per 1M input tokens
  output: number | null // USD per 1M output tokens
  note: string
}
export type AiModelSettings = { model: string; models: AiModel[] }

export function getAiModel() {
  return apiRequest<AiModelSettings>('/api/v1/admin/ai-model', { method: 'GET' })
}

export function saveAiModel(model: string) {
  return apiRequest<AiModelSettings>('/api/v1/admin/ai-model', {
    method: 'PUT',
    body: JSON.stringify({ model }),
  })
}

export type UploadStats = {
  id: string
  name: string
  email: string
  is_admin: boolean
  is_banned: boolean
  today: number
  last_7_days: number
  last_30_days: number
  total: number
  last_upload_at: string | null
}

export function listUploadStats(page = 1, perPage = 10, q = '') {
  return apiRequest<Page<UploadStats>>(
    `/api/v1/admin/upload-stats?page=${page}&per_page=${perPage}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
    { method: 'GET' },
  )
}

export type UploadBucket = { label: string; count: number }
export type UploadDetail = {
  id: string
  name: string
  email: string
  total: number
  total_bytes: number
  by_status: Record<string, number>
  by_day: UploadBucket[]
  by_week: UploadBucket[]
  by_month: UploadBucket[]
  recent: {
    id: string
    filename: string | null
    status: string
    size_bytes: number | null
    created_at: string
    error_message: string | null
  }[]
}

export function getUploadDetail(accountId: string) {
  return apiRequest<UploadDetail>(`/api/v1/admin/upload-stats/${accountId}`, { method: 'GET' })
}
