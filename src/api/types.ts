export type User = {
  id: string
  name: string
  email: string
  email_verified: boolean
  is_admin: boolean
  // admin approval is on and this account hasn't been let in yet
  access_pending?: boolean
}

export type AuthTokens = {
  access_token: string
  refresh_token: string
  token_type: string
}

export type AuthPayload = {
  user: User
  tokens: AuthTokens
}

export type StrategyType = {
  id: string
  name: string
  type: string
  is_active: boolean
  account_id: string | null
  account_ids: string[]
  credentials_id: string
  created_at: string | null
  updated_at: string | null
}

export type Strategy = {
  id: string
  name: string
  symbol: string
  type: 'buy' | 'sell' | string
  magic_number: number
  average_gain: number
  take_profit: number
  volume: number
  volume_increment: number
  volume_threshold: number
  volume_base: number
  strategy_type_id: string
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

export type Account = {
  id: string
  name: string
  broker: string
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

export type ActivityOrder = {
  id: string
  order_id: number
  order_type: string
  order_status: string
  order_requested_price: number
  order_filled_price: number
  order_volume: number
  order_profit: number
  order_time: number
  order_symbol: string
  order_magic_number: number
  position_id: number | null
  cycle_id: string
  strategy_id: string | null
  strategy_name: string | null
  created_at: string | null
  updated_at: string | null
}

export type ActivityCycle = {
  id: string
  cycle_count: number
  cycle_type: string
  cycle_status: string
  cycle_magic_number: number
  created_at: string | null
  updated_at: string | null
  symbol: string | null
  strategy_name: string | null
  order_count: number
  open_order_count: number
  total_profit: number
  total_volume: number
  orders: ActivityOrder[]
}

export type ActivityPageResult = {
  items: ActivityCycle[]
  page: number
  per_page: number
  total: number
  total_pages: number
}
