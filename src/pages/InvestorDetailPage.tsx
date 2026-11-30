import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import {
  ColumnChart,
  DonutChart,
  HBarChart,
  inr,
  type ColumnPoint,
} from '@/components/charts'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { getInvestor, type Holding, type InvestorDetail } from '@/api/investors'

const HORIZONS = [
  { key: '1y', years: 1, label: '1Y' },
  { key: '3y', years: 3, label: '3Y' },
  { key: '5y', years: 5, label: '5Y' },
] as const

// Fund return over the horizon: absolute for 1Y, annualised (CAGR) for 3Y/5Y,
// matching how AMFI reports the benchmark. null if the old NAV is missing.
function fundReturn(h: Holding, key: '1y' | '3y' | '5y', years: number): number | null {
  const past = h[`fund_${key}_close`]
  if (!past || !h.nav_inr) return null
  return (Math.pow(h.nav_inr / past, 1 / years) - 1) * 100
}

const BAND = 1.0 // pp: within ±BAND of the benchmark counts as in-line
const NEAR = 0.25 // pp: flag funds whose diff is within NEAR of ±BAND

type Bucket = 'Outperformed' | 'In-line' | 'Underperformed'
const BUCKET_COLORS: Record<Bucket, string> = {
  Outperformed: '#16a34a',
  'In-line': '#d4a017',
  Underperformed: '#e11d48',
}

type Merged = { name: string; value: number; h: Holding }

// One row per fund (folios of the same ISIN are combined, value summed).
function mergeFunds(holdings: Holding[]): Merged[] {
  const m = new Map<string, Merged>()
  holdings.forEach((h) => {
    const key = h.isin ?? h.scheme_name ?? h.id
    const cur = m.get(key)
    const v = h.market_value ?? 0
    if (cur) cur.value += v
    else m.set(key, { name: h.scheme_name ?? 'Unknown', value: v, h })
  })
  return [...m.values()]
}

function bucketsFor(funds: Merged[], key: '1y' | '3y' | '5y', years: number) {
  const value: Record<Bucket, number> = { Outperformed: 0, 'In-line': 0, Underperformed: 0 }
  let notRated = 0
  const near: { name: string; diff: number }[] = []
  funds.forEach((f) => {
    const fr = fundReturn(f.h, key, years)
    const br = f.h[`benchmark_return_${key}`]
    if (fr == null || br == null) {
      notRated += f.value
      return
    }
    const diff = fr - br
    const b: Bucket = diff > BAND ? 'Outperformed' : diff < -BAND ? 'Underperformed' : 'In-line'
    value[b] += f.value
    if (Math.abs(Math.abs(diff) - BAND) <= NEAR) near.push({ name: f.name, diff })
  })
  const rated = value.Outperformed + value['In-line'] + value.Underperformed
  return { value, rated, notRated, near }
}

const pctText =(v: number | null) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`)
const tone = (v: number | null) => (v == null ? '' : v >= 0 ? 'text-green-400' : 'text-red-400')

const fmtDate = (s: string | null) =>
  s ? new Date(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

function sumBy<T>(items: T[], key: (t: T) => string, val: (t: T) => number) {
  const m = new Map<string, number>()
  items.forEach((i) => m.set(key(i), (m.get(key(i)) ?? 0) + val(i)))
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)
}

export function InvestorDetailPage() {
  const { id = '' } = useParams()
  const [data, setData] = useState<InvestorDetail | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getInvestor(id)
      .then(setData)
      .catch((e) => setError(e.message))
  }, [id])

  const charts = useMemo(() => {
    if (!data) return null
    const byCategory = sumBy(data.holdings, (h) => h.scheme_category ?? 'Other', (h) => h.market_value ?? 0)
    const bySubCategory = sumBy(
      data.holdings,
      (h) => h.sub_scheme_category ?? 'Other',
      (h) => h.market_value ?? 0,
    )
    const byAmc = sumBy(data.holdings, (h) => h.amc_name ?? 'Other', (h) => h.market_value ?? 0)

    const months = new Map<string, ColumnPoint>()
    data.transactions.forEach((t) => {
      if (!t.date || t.amount_inr == null) return
      const d = new Date(t.date)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
      const p = months.get(key) ?? { label, invested: 0, redeemed: 0 }
      if (t.amount_inr >= 0) p.invested += t.amount_inr
      else p.redeemed += -t.amount_inr
      months.set(key, p)
    })
    const flow = [...months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v)
    const funds = mergeFunds(data.holdings)
    const perf = HORIZONS.map((p) => ({ ...p, ...bucketsFor(funds, p.key, p.years) }))
    return { byCategory, bySubCategory, byAmc, flow, perf }
  }, [data])

  if (error) {
    return (
      <AppShell title="User">
        <p className="text-sm text-destructive">{error}</p>
      </AppShell>
    )
  }
  if (!data || !charts) {
    return (
      <AppShell title="User">
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </AppShell>
    )
  }

  const gain = data.market_value - data.total_cost
  const pct = data.total_cost ? (gain / data.total_cost) * 100 : 0

  return (
    <AppShell title={data.name ?? 'User'}>
      <Link to="/app/users" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All users
      </Link>

      {charts.perf.map((p) => (
        <Card key={p.key}>
          <CardHeader>
            <CardTitle>{p.label} performance vs benchmark</CardTitle>
            <CardDescription>
              Share of rated funds by current market value. Outperformed: more than +{BAND.toFixed(2)} pp
              above benchmark; In-line: within ±{BAND.toFixed(2)} pp; Underperformed: more than{' '}
              {BAND.toFixed(2)} pp below.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <div className="mb-2 text-sm font-medium">Performance buckets (rated funds)</div>
                <DonutChart
                  size={220}
                  data={(Object.keys(p.value) as Bucket[])
                    .filter((b) => p.value[b] > 0)
                    .map((b) => ({ label: b, value: p.value[b], color: BUCKET_COLORS[b] }))}
                />
              </div>
              <div>
                <div className="mb-2 text-sm font-medium">Rated vs not rated</div>
                <DonutChart
                  size={220}
                  data={[
                    { label: 'Rated', value: p.rated, color: '#b39d6b' },
                    { label: 'Not rated', value: p.notRated, color: '#6b7280' },
                  ].filter((s) => s.value > 0)}
                />
              </div>
            </div>
            {p.near.length ? (
              <div className="text-xs text-muted-foreground">
                Near the ±{BAND.toFixed(2)} pp boundary:{' '}
                {p.near.map((n) => `${n.name} (${pctText(n.diff)} pp)`).join('; ')}
              </div>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Percentages reflect each performance bucket (Outperformed / In-line / Underperformed) as a share
              of rated funds — those with a complete track record for the period — weighted by current market
              value, and total 100%. Funds without a full track record for the period are excluded, as they
              cannot yet be meaningfully compared against a benchmark.
            </p>
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardContent className="grid gap-x-8 gap-y-3 pt-6 text-sm sm:grid-cols-2">
          <Info label="PAN" value={data.pan} />
          <Info label="Email" value={data.email} />
          <Info label="Phone" value={data.phone_no?.toString()} />
          <Info label="Statement period" value={`${fmtDate(data.statement_from)} – ${fmtDate(data.statement_to)}`} />
          <div className="sm:col-span-2">
            <Info label="Address" value={data.address} />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-4">
        <Kpi label="Current value" value={inr(data.market_value)} />
        <Kpi label="Invested" value={inr(data.total_cost)} />
        <Kpi
          label="Gain / loss"
          value={`${gain >= 0 ? '+' : ''}${inr(gain)}`}
          sub={`${pct.toFixed(1)}%`}
          tone={gain >= 0 ? 'text-green-400' : 'text-red-400'}
        />
        <Kpi label="Schemes" value={String(data.holdings_count)} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Allocation by category</CardTitle>
          </CardHeader>
          <CardContent>
            <DonutChart data={charts.byCategory} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Allocation by AMC</CardTitle>
          </CardHeader>
          <CardContent>
            <DonutChart data={charts.byAmc} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Allocation by sub-category</CardTitle>
          <CardDescription>Share of current value in each scheme sub-category.</CardDescription>
        </CardHeader>
        <CardContent>
          <DonutChart data={charts.bySubCategory} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Fund vs benchmark</CardTitle>
          <CardDescription>
            Fund return from NAV 1/3/5 years before the valuation date (3Y and 5Y are annualised).
            Difference is fund minus benchmark.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Scheme / benchmark</TableHead>
                {HORIZONS.map((p) => (
                  <TableHead key={p.key} className="text-right">
                    {p.label} fund
                  </TableHead>
                ))}
                {HORIZONS.map((p) => (
                  <TableHead key={p.key} className="text-right">
                    {p.label} bench
                  </TableHead>
                ))}
                {HORIZONS.map((p) => (
                  <TableHead key={p.key} className="text-right">
                    {p.label} diff
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.holdings.map((h) => {
                const fund = HORIZONS.map((p) => fundReturn(h, p.key, p.years))
                const bench = HORIZONS.map((p) => h[`benchmark_return_${p.key}`])
                return (
                  <TableRow key={h.id}>
                    <TableCell className="max-w-64 whitespace-normal">
                      <div className="font-medium">{h.scheme_name}</div>
                      <div className="text-xs text-muted-foreground">{h.benchmark ?? 'No benchmark'}</div>
                    </TableCell>
                    {fund.map((v, i) => (
                      <TableCell key={`f${i}`} className={`text-right ${tone(v)}`}>
                        {pctText(v)}
                      </TableCell>
                    ))}
                    {bench.map((v, i) => (
                      <TableCell key={`b${i}`} className="text-right text-muted-foreground">
                        {pctText(v)}
                      </TableCell>
                    ))}
                    {fund.map((v, i) => {
                      const d = v != null && bench[i] != null ? v - bench[i] : null
                      return (
                        <TableCell key={`d${i}`} className={`text-right font-medium ${tone(d)}`}>
                          {pctText(d)}
                        </TableCell>
                      )
                    })}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Value vs invested, by scheme</CardTitle>
          <CardDescription>Dark bar is current value, light bar is amount invested.</CardDescription>
        </CardHeader>
        <CardContent>
          <HBarChart
            aLabel="Current value"
            bLabel="Invested"
            rows={data.holdings.map((h) => ({
              label: h.scheme_name ?? 'Unknown',
              a: h.market_value ?? 0,
              b: h.total_cost ?? 0,
            }))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Monthly cash flow</CardTitle>
          <CardDescription>Money invested vs redeemed each month.</CardDescription>
        </CardHeader>
        <CardContent>
          <ColumnChart data={charts.flow} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Holdings</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Scheme</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Units</TableHead>
                <TableHead className="text-right">NAV</TableHead>
                <TableHead className="text-right">Invested</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead className="text-right">Return</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.holdings.map((h) => {
                const g = (h.market_value ?? 0) - (h.total_cost ?? 0)
                const p = h.total_cost ? (g / h.total_cost) * 100 : 0
                return (
                  <TableRow key={h.id}>
                    <TableCell className="max-w-64 whitespace-normal">
                      <div className="font-medium">{h.scheme_name}</div>
                      <div className="text-xs text-muted-foreground">
                        {h.amc_name} · Folio {h.folio_no}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{h.scheme_category ?? '—'}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{h.closing_units?.toFixed(3) ?? '—'}</TableCell>
                    <TableCell className="text-right">{h.nav_inr?.toFixed(2) ?? '—'}</TableCell>
                    <TableCell className="text-right">{inr(h.total_cost)}</TableCell>
                    <TableCell className="text-right">{inr(h.market_value)}</TableCell>
                    <TableCell className={`text-right ${g >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {p.toFixed(1)}%
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent transactions</CardTitle>
          <CardDescription>Latest 25 of {data.transactions.length}</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Units</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...data.transactions].reverse().slice(0, 25).map((t) => (
                <TableRow key={t.transaction_id}>
                  <TableCell>{fmtDate(t.date)}</TableCell>
                  <TableCell className="max-w-80 truncate" title={t.description ?? ''}>
                    {t.description}
                  </TableCell>
                  <TableCell className="text-right">{t.units?.toFixed(3) ?? '—'}</TableCell>
                  <TableCell
                    className={`text-right ${(t.amount_inr ?? 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}
                  >
                    {inr(t.amount_inr)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </AppShell>
  )
}

function Info({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div>{value || '—'}</div>
    </div>
  )
}

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className={`text-xl font-semibold ${tone ?? ''}`}>{value}</div>
        {sub ? <div className={`text-sm ${tone ?? ''}`}>{sub}</div> : null}
      </CardContent>
    </Card>
  )
}
