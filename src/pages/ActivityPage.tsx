import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from 'lucide-react'
import { listActivity, type ActivityCycle } from '@/api/activity'
import { AppShell } from '@/components/AppShell'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAuth } from '@/context/AuthContext'

const PER_PAGE = 10

function formatDate(value: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

function formatOrderTime(value: number | null | undefined) {
  if (value == null || value === 0) return '—'
  const ms = value > 1e12 ? value : value > 1e10 ? value : value * 1000
  const date = new Date(ms)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString()
}

function formatPrice(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return '—'
  return value.toFixed(5)
}

function formatVolume(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return '—'
  return value.toFixed(2)
}

function formatProfit(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(2)}`
}

function calcSlippage(requested: number, filled: number) {
  if (
    !Number.isFinite(requested) ||
    !Number.isFinite(filled) ||
    requested === 0
  ) {
    return null
  }
  const points = filled - requested
  const percent = (points / requested) * 100
  return { points, percent }
}

function formatSlippagePoints(value: number) {
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(5)}`
}

function formatSlippagePercent(value: number) {
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(4)}%`
}

/** Positive = adverse for the side (buy filled higher / sell filled lower). */
function adverseSlippage(orderType: string, points: number) {
  const t = orderType.toLowerCase()
  if (t === 'buy') return points > 0
  if (t === 'sell') return points < 0
  return points !== 0
}

function slippageClass(orderType: string, points: number) {
  if (points === 0) return 'text-muted-foreground'
  return adverseSlippage(orderType, points)
    ? 'text-red-600 dark:text-red-400'
    : 'text-emerald-600 dark:text-emerald-400'
}

function typeVariant(type: string): 'default' | 'secondary' | 'outline' {
  const t = type.toLowerCase()
  if (t === 'buy') return 'default'
  if (t === 'sell') return 'secondary'
  return 'outline'
}

function statusVariant(
  status: string,
): 'default' | 'secondary' | 'outline' | 'destructive' {
  const s = status.toLowerCase()
  if (s === 'active' || s === 'open') return 'default'
  if (s === 'completed' || s === 'closed') return 'secondary'
  return 'outline'
}

function profitClass(value: number) {
  if (value > 0) return 'text-emerald-600 dark:text-emerald-400'
  if (value < 0) return 'text-red-600 dark:text-red-400'
  return ''
}

function CycleRow({ cycle }: { cycle: ActivityCycle }) {
  return (
    <Collapsible className="rounded-xl ring-1 ring-foreground/10">
      <CollapsibleTrigger className="group flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40">
        <ChevronDownIcon className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-[family-name:var(--font-display)] text-base font-semibold">
              Cycle #{cycle.cycle_count}
            </span>
            {cycle.symbol ? (
              <span className="text-sm text-muted-foreground">{cycle.symbol}</span>
            ) : null}
            <Badge variant={typeVariant(cycle.cycle_type)}>
              {cycle.cycle_type.toUpperCase()}
            </Badge>
            <Badge variant={statusVariant(cycle.cycle_status)}>
              {cycle.cycle_status}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {formatDate(cycle.created_at)}
            {cycle.strategy_name ? ` · ${cycle.strategy_name}` : ''}
            {' · '}
            {cycle.order_count} order{cycle.order_count === 1 ? '' : 's'}
            {cycle.open_order_count > 0 ? ` · ${cycle.open_order_count} open` : ''}
            {' · '}vol {formatVolume(cycle.total_volume)}
          </p>
        </div>
        <span
          className={`shrink-0 tabular-nums text-sm font-medium ${profitClass(cycle.total_profit)}`}
        >
          {formatProfit(cycle.total_profit)}
        </span>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className="border-t px-4 py-3">
          {cycle.orders.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No orders in this cycle yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Ticket</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Volume</TableHead>
                  <TableHead className="text-right">Requested</TableHead>
                  <TableHead className="text-right">Filled</TableHead>
                  <TableHead className="text-right">Slippage</TableHead>
                  <TableHead className="text-right">Profit</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cycle.orders.map((order, index) => {
                  const slip = calcSlippage(
                    order.order_requested_price,
                    order.order_filled_price,
                  )
                  return (
                    <TableRow key={order.id}>
                      <TableCell className="text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {order.order_id}
                      </TableCell>
                      <TableCell>
                        <Badge variant={typeVariant(order.order_type)}>
                          {order.order_type}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(order.order_status)}>
                          {order.order_status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatVolume(order.order_volume)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {formatPrice(order.order_requested_price)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {formatPrice(order.order_filled_price)}
                      </TableCell>
                      <TableCell
                        className={`text-right font-mono text-xs tabular-nums ${
                          slip
                            ? slippageClass(order.order_type, slip.points)
                            : 'text-muted-foreground'
                        }`}
                      >
                        {slip ? (
                          <span className="inline-flex flex-col items-end leading-tight">
                            <span>{formatSlippagePoints(slip.points)}</span>
                            <span className="text-[0.65rem] opacity-80">
                              {formatSlippagePercent(slip.percent)}
                            </span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell
                        className={`text-right tabular-nums ${profitClass(order.order_profit)}`}
                      >
                        {formatProfit(order.order_profit)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatOrderTime(order.order_time)}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

export function ActivityPage() {
  const { user, isLoading } = useAuth()
  const [items, setItems] = useState<ActivityCycle[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [error, setError] = useState('')
  const [loadingList, setLoadingList] = useState(true)

  const refresh = useCallback(async (pageNum: number) => {
    setLoadingList(true)
    setError('')
    try {
      const data = await listActivity(pageNum, PER_PAGE)
      setItems(data.items)
      setPage(data.page)
      setTotal(data.total)
      setTotalPages(data.total_pages)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity')
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    if (user) void refresh(page)
  }, [user, page, refresh])

  if (isLoading) {
    return (
      <div className="grid min-h-svh place-items-center text-muted-foreground">
        Loading…
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  const from = total === 0 ? 0 : (page - 1) * PER_PAGE + 1
  const to = Math.min(page * PER_PAGE, total)

  return (
    <AppShell title="Activity">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/app"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" />
          Back
        </Link>
        <p className="text-sm text-muted-foreground">
          Orders grouped by cycle (buy / sell)
        </p>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {loadingList ? (
        <p className="text-sm text-muted-foreground">Loading activity…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No cycles yet. Orders appear here when a strategy opens a cycle.
        </p>
      ) : (
        <>
          <div className="space-y-2">
            {items.map((cycle) => (
              <CycleRow key={cycle.id} cycle={cycle} />
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-sm text-muted-foreground">
              Showing {from}–{to} of {total}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || loadingList}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeftIcon className="size-4" />
                Previous
              </Button>
              <span className="min-w-20 text-center text-sm tabular-nums text-muted-foreground">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || loadingList}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRightIcon className="size-4" />
              </Button>
            </div>
          </div>
        </>
      )}
    </AppShell>
  )
}
