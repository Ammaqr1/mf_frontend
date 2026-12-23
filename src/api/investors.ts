import { apiRequest } from './client'
import type { Page } from '@/components/Pagination'

import type { Label } from './labels'

export type InvestorSummary = {
  id: string
  name: string | null
  email: string | null
  pan: string | null
  phone_no: number | null
  statement_from: string | null
  statement_to: string | null
  holdings_count: number
  total_cost: number
  market_value: number
  nav_date: string | null // latest NAV date across holdings
  labels: Label[] // the caller's labels on this investor
}

export type Holding = {
  id: string
  amc_name: string | null
  folio_no: string | null
  scheme_name: string | null
  scheme_type: string | null
  scheme_category: string | null
  sub_scheme_category: string | null
  isin: string | null
  benchmark: string | null
  // AMFI benchmark returns in %, as of nav_date (3y / 5y are annualised)
  benchmark_return_1y: number | null
  benchmark_return_3y: number | null
  benchmark_return_5y: number | null
  // fund NAV 1 / 3 / 5 years before nav_date
  fund_1y_close: number | null
  fund_3y_close: number | null
  fund_5y_close: number | null
  nav_date: string | null
  nav_inr: number | null
  closing_units: number | null
  total_cost: number | null
  market_value: number | null
}

export type Transaction = {
  transaction_id: string
  scheme_id: string
  date: string | null
  description: string | null
  amount_inr: number | null
  units: number | null
  nav: number | null
  type: string | null
}

export type InvestorDetail = InvestorSummary & {
  address: string | null
  notes?: string | null
  ai_notes?: string | null
  holdings: Holding[]
  transactions: Transaction[]
}

export function listInvestors(page = 1, perPage = 10, q = '', labelId = '') {
  return apiRequest<Page<InvestorSummary>>(
    `/api/v1/users?page=${page}&per_page=${perPage}${q ? `&q=${encodeURIComponent(q)}` : ''}${labelId ? `&label_id=${labelId}` : ''}`,
    { method: 'GET' },
    true,
  )
}

export function getInvestor(id: string) {
  return apiRequest<InvestorDetail>(`/api/v1/users/${id}`, { method: 'GET' }, true)
}

// Save the advisor's own notes for this investor.
export function saveInvestorNotes(id: string, notes: string) {
  return apiRequest<{ notes: string | null }>(
    `/api/v1/users/${id}/notes`,
    { method: 'PUT', body: JSON.stringify({ notes }) },
    true,
  )
}

// Generate the critic findings (AI bullet points) from the investor's CAS holdings.
export function generateCriticFindings(id: string) {
  return apiRequest<{ ai_notes: string | null }>(
    `/api/v1/users/${id}/ai-notes`,
    { method: 'POST' },
    true,
  )
}

export type BenchmarkSearchResult = {
  updated_holdings: number
  benchmarks: { benchmark: string; nav_date: string; saved: boolean; error: string | null }[]
}

export type BenchmarkJob = {
  status: 'idle' | 'running' | 'done' | 'error'
  result: BenchmarkSearchResult | null
  error: string | null
}

// Both lookups run in the background on the server (they outlive proxy
// timeouts); start one, then poll getBenchmarkJob until it is done / error.

// AI web search for the benchmark figures as of navDate; saved on the holdings.
export function searchBenchmarks(id: string, navDate: string | null) {
  return apiRequest<BenchmarkJob>(
    `/api/v1/users/${id}/benchmark-search`,
    { method: 'POST', body: JSON.stringify({ nav_date: navDate }) },
    true,
  )
}

// Refresh benchmark returns of all holdings from the AMFI report.
export function refreshBenchmarksAmfi(id: string) {
  return apiRequest<BenchmarkJob>(
    `/api/v1/users/${id}/benchmark-amfi`,
    { method: 'POST' },
    true,
  )
}

// Retry the NAV + scheme details + benchmark fetches of the CAS import.
export function refreshNavData(id: string) {
  return apiRequest<BenchmarkJob>(`/api/v1/users/${id}/nav-refresh`, { method: 'POST' }, true)
}

export function getBenchmarkJob(id: string, kind: 'ai' | 'amfi' | 'nav') {
  return apiRequest<BenchmarkJob>(
    `/api/v1/users/${id}/benchmark-status/${kind}`,
    { method: 'GET' },
    true,
  )
}

export type Account = { id: string; name: string; email: string }
export type AddedBy = {
  added_by: Account | null
  last_upload_by: Account | null
  labels_by_account: (Account & { labels: { id: string; name: string; color: string }[] })[]
}

// Admin only: who added this investor and which labels each account put on it.
export function getAddedBy(id: string) {
  return apiRequest<AddedBy>(`/api/v1/users/${id}/added-by`, { method: 'GET' }, true)
}

export type Share = { id: string; status: 'pending' | 'accepted'; name: string; email: string }
export type IncomingInvite = {
  id: string
  investor: { id: string; name: string | null; pan: string | null }
  invited_by: Account
  created_at: string
}

export const listShares = (id: string) =>
  apiRequest<Share[]>(`/api/v1/users/${id}/shares`, { method: 'GET' }, true)

export const inviteToInvestor = (id: string, email: string) =>
  apiRequest<Share>(`/api/v1/users/${id}/shares`, { method: 'POST', body: JSON.stringify({ email }) }, true)

export const revokeShare = (id: string, shareId: string) =>
  apiRequest<void>(`/api/v1/users/${id}/shares/${shareId}`, { method: 'DELETE' }, true)

export const listIncomingInvites = () =>
  apiRequest<IncomingInvite[]>('/api/v1/users/shares/incoming', { method: 'GET' }, true)

export const acceptInvite = (shareId: string) =>
  apiRequest<unknown>(`/api/v1/users/shares/${shareId}/accept`, { method: 'POST' }, true)

export const declineInvite = (shareId: string) =>
  apiRequest<void>(`/api/v1/users/shares/${shareId}/decline`, { method: 'POST' }, true)

export const listShareCandidates = (id: string) =>
  apiRequest<Account[]>(`/api/v1/users/${id}/share-candidates`, { method: 'GET' }, true)
