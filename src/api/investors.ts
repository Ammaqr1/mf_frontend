import { apiRequest } from './client'
import type { Page } from '@/components/Pagination'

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
  holdings: Holding[]
  transactions: Transaction[]
}

export function listInvestors(page = 1, perPage = 10) {
  return apiRequest<Page<InvestorSummary>>(
    `/api/v1/users?page=${page}&per_page=${perPage}`,
    { method: 'GET' },
    true,
  )
}

export function getInvestor(id: string) {
  return apiRequest<InvestorDetail>(`/api/v1/users/${id}`, { method: 'GET' }, true)
}
