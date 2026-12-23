import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, CalendarDays, Download, Landmark, NotebookPen, RefreshCw, Share2, Sparkles, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AppShell } from '@/components/AppShell'
import { ShareDialog } from '@/components/ShareUi'
import {
  ColumnChart,
  DonutChart,
  TimelineChart,
  HBarChart,
  inr,
  type ColumnPoint,
} from '@/components/charts'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { generateCriticFindings, saveInvestorNotes, getBenchmarkJob, getInvestor, refreshBenchmarksAmfi, refreshNavData, searchBenchmarks, type BenchmarkJob, type BenchmarkSearchResult, type Holding, type InvestorDetail } from '@/api/investors'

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

// XIRR (annualised, %) of dated cash flows: bisection on the NPV. Needs at least one
// outflow and one inflow; null if there is no sign change or no solution in range.
function xirr(flows: { t: number; amount: number }[]): number | null {
  if (!flows.some((f) => f.amount < 0) || !flows.some((f) => f.amount > 0)) return null
  const t0 = Math.min(...flows.map((f) => f.t))
  const npv = (r: number) =>
    flows.reduce((sum, f) => sum + f.amount / Math.pow(1 + r, (f.t - t0) / (365 * 864e5)), 0)
  let lo = -0.9999
  let hi = 100
  if (npv(lo) * npv(hi) > 0) return null
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    if (npv(lo) * npv(mid) <= 0) hi = mid
    else lo = mid
  }
  return ((lo + hi) / 2) * 100
}

const TOAST_MAX_CHARS = 120 // longer error text is replaced by a generic message

const safeMsg = (msg: string | undefined | null, fallback = 'Something went wrong') =>
  msg && msg.length <= TOAST_MAX_CHARS ? msg : fallback
const NOTES_PREVIEW = 3 // AI points shown before the "More" button

const BAND = 1.0 // pp: within ±BAND of the benchmark counts as in-line
const NEAR = 0.25 // pp: flag funds whose diff is within NEAR of ±BAND

type Bucket = 'Outperformed' | 'In-line' | 'Underperformed'
const BUCKET_COLORS: Record<Bucket, string> = {
  Outperformed: '#16a34a',
  'In-line': '#d4a017',
  Underperformed: '#e11d48',
}

type Merged = { name: string; value: number; units: number; h: Holding }

// One row per fund (folios of the same ISIN are combined, value summed).
function mergeFunds(holdings: Holding[]): Merged[] {
  const m = new Map<string, Merged>()
  holdings.forEach((h) => {
    const key = h.isin ?? h.scheme_name ?? h.id
    const cur = m.get(key)
    const v = h.market_value ?? 0
    const u = h.closing_units ?? 0
    if (cur) {
      cur.value += v
      cur.units += u
    } else m.set(key, { name: h.scheme_name ?? 'Unknown', value: v, units: u, h })
  })
  return [...m.values()]
}

function bucketsFor(funds: Merged[], key: '1y' | '3y' | '5y', years: number) {
  const value: Record<Bucket, number> = { Outperformed: 0, 'In-line': 0, Underperformed: 0 }
  let notRated = 0
  const near: { name: string; diff: number }[] = []
  // total rupee shortfall over the period for underperformers:
  // units × (NAV had it grown at the benchmark rate − actual NAV)
  let shortfall = 0
  const shortfallFunds: { name: string; diff: number; loss: number }[] = []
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
    if (b === 'Underperformed') {
      const past = f.h[`fund_${key}_close`]
      const nav = f.h.nav_inr
      if (past && nav) {
        const benchNav = past * Math.pow(1 + br / 100, years)
        const loss = f.units * (benchNav - nav)
        shortfall += loss
        shortfallFunds.push({ name: f.name, diff, loss })
      }
    }
    if (Math.abs(Math.abs(diff) - BAND) <= NEAR) near.push({ name: f.name, diff })
  })
  const rated = value.Outperformed + value['In-line'] + value.Underperformed
  shortfallFunds.sort((a, b) => b.loss - a.loss)
  return { value, rated, notRated, near, shortfall, shortfallFunds }
}

const CONCENTRATION_LIMIT = 30 // % of portfolio value
const RED_SHADES = [ '#be123c','#e11d48', '#fb7185', '#ffe4e6', '#fda4af', '#f43f5e', '#9f1239', '#881337']

// Slices above the limit are drawn in red shades; the rest keep the default palette.
function flagConcentration(data: { label: string; value: number }[]) {
  const total = data.reduce((s, d) => s + d.value, 0)
  let r = 0
  return data.map((d) =>
    total > 0 && (d.value / total) * 100 > CONCENTRATION_LIMIT
      ? { ...d, color: RED_SHADES[r++ % RED_SHADES.length] }
      : d,
  )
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

// The draft lives in this component, not the page: typing re-renders only the
// dialog, instead of every chart and table on the investor page per keystroke.
function NotesDialog({
  open,
  initial,
  investorName,
  onClose,
  onSave,
}: {
  open: boolean
  initial: string
  investorName: string | null
  onClose: () => void
  onSave: (notes: string) => Promise<void>
}) {
  const [draft, setDraft] = useState(initial)
  const [saving, setSaving] = useState(false)

  // start from the saved note each time the dialog opens
  useEffect(() => {
    if (open) setDraft(initial)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const save = async () => {
    setSaving(true)
    try {
      await onSave(draft)
      onClose()
    } catch {
      /* toast shown by the page; keep the dialog open */
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Advisory notes</DialogTitle>
          <DialogDescription>Calls, goals, follow-ups for {investorName ?? 'this investor'}.</DialogDescription>
        </DialogHeader>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={8}
          autoFocus
          placeholder="Write a note…"
          aria-label="Advisory notes"
          className="block w-full resize-y rounded-md border bg-background px-3 py-2 text-sm"
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={saving} onClick={save}>
            {saving ? 'Saving…' : 'Save notes'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function InvestorDetailPage() {
  const { id = '' } = useParams()
  const [data, setData] = useState<InvestorDetail | null>(null)
  const [error, setError] = useState('')
  const [showAllNotes, setShowAllNotes] = useState(false)
  const [searching, setSearching] = useState(false)
  const [amfiBusy, setAmfiBusy] = useState(false)
  const [navBusy, setNavBusy] = useState(false)
  const [criticBusy, setCriticBusy] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [notesExpanded, setNotesExpanded] = useState(false)
  const [exporting, setExporting] = useState<'pdf' | 'ppt' | null>(null)

  const runExport = async (kind: 'pdf' | 'ppt') => {
    setExporting(kind)
    try {
      const title = `${data?.name ?? 'Investor'} - portfolio report`
      if (kind === 'pdf') {
        if (!data || !charts) return
        const { exportPortfolioReview } = await import('@/lib/portfolioPdf')
        await exportPortfolioReview({
          investor: data.name ?? 'Investor',
          navDate: data.holdings.map((h) => h.nav_date).filter((d): d is string => !!d).sort().at(-1) ?? null,
          holdings: data.holdings,
          transactions: data.transactions,
          // same coloring as the pies on this page (red shades above the concentration limit)
          byAmc: flagConcentration(charts.byAmc),
          byCategory: charts.byCategory,
          bySubCategory: flagConcentration(charts.bySubCategory),
          perf: charts.perf,
          aiPoints: (data.ai_notes ?? '')
            .split('\n')
            .map((l) => l.replace(/^\s*[*\-•]\s*(-\s*)?/, '').trim())
            .filter(Boolean),
          band: BAND,
          versus: data.holdings.map((h) => ({
            name: h.scheme_name ?? 'Unknown',
            benchmark: h.benchmark,
            fund: HORIZONS.map((p) => fundReturn(h, p.key, p.years)),
            bench: HORIZONS.map((p) => h[`benchmark_return_${p.key}`]),
          })),
        })
        return
      }
      const { exportPpt } = await import('@/lib/exportReport')
      await exportPpt(document.body, title)
    } catch (e) {
      toast.error(safeMsg(e instanceof Error ? e.message : null, 'Export failed'))
    } finally {
      setExporting(null)
    }
  }

  const reportBenchmarks = (res: BenchmarkSearchResult) => {
    const failed = res.benchmarks.filter((b) => !b.saved)
    if (res.updated_holdings > 0) {
      toast.success(`Benchmark returns updated for ${res.updated_holdings} holding(s)`, {
        description: failed.length
          ? safeMsg(`Not found: ${failed.map((b) => b.benchmark).join(', ')}`)
          : undefined,
      })
    } else {
      toast.error('No benchmark returns found', {
        description: failed.length
          ? safeMsg(failed.map((b) => `${b.benchmark}: ${b.error ?? 'no figures'}`).join('; '))
          : 'No holdings with a benchmark and NAV date.',
      })
    }
  }

  // Poll a background benchmark job until it finishes, then refresh + report.
  const pollJob = async (kind: 'ai' | 'amfi' | 'nav', first: BenchmarkJob) => {
    const setBusy = kind === 'ai' ? setSearching : kind === 'nav' ? setNavBusy : setAmfiBusy
    setBusy(true)
    try {
      let job = first
      while (job.status === 'running') {
        await new Promise((r) => setTimeout(r, 3000))
        job = await getBenchmarkJob(id, kind)
      }
      if (job.status === 'done' && job.result) {
        setData(await getInvestor(id))
        reportBenchmarks(job.result)
      } else {
        toast.error(safeMsg(job.error))
      }
    } catch (e) {
      toast.error(safeMsg(e instanceof Error ? e.message : null))
    } finally {
      setBusy(false)
    }
  }

  const runBenchmarkSearch = async () => {
    setSearching(true)
    try {
      const nav =
        data?.holdings.map((h) => h.nav_date).filter((d): d is string => !!d).sort().at(-1) ?? null
      await pollJob('ai', await searchBenchmarks(id, nav ? nav.slice(0, 10) : null))
    } catch (e) {
      setSearching(false)
      toast.error(safeMsg(e instanceof Error ? e.message : null))
    }
  }

  const runAmfiBenchmark = async () => {
    setAmfiBusy(true)
    try {
      await pollJob('amfi', await refreshBenchmarksAmfi(id))
    } catch (e) {
      setAmfiBusy(false)
      toast.error(safeMsg(e instanceof Error ? e.message : null))
    }
  }

  const openNotes = () => setNotesOpen(true)

  // throws on failure so the dialog stays open with the typed text
  const saveNotes = async (notes: string) => {
    try {
      const res = await saveInvestorNotes(id, notes)
      setData((d) => (d ? { ...d, notes: res.notes } : d))
      toast.success('Notes saved')
    } catch (e) {
      toast.error(safeMsg(e instanceof Error ? e.message : null, 'Could not save notes'))
      throw e
    }
  }

  const runCriticFindings = async () => {
    setCriticBusy(true)
    try {
      const res = await generateCriticFindings(id)
      setData((d) => (d ? { ...d, ai_notes: res.ai_notes } : d))
      setShowAllNotes(false)
      toast.success('Critic findings generated')
    } catch (e) {
      toast.error(safeMsg(e instanceof Error ? e.message : null, 'Could not generate critic findings'))
    } finally {
      setCriticBusy(false)
    }
  }

  const runNavRefresh = async () => {
    setNavBusy(true)
    try {
      await pollJob('nav', await refreshNavData(id))
    } catch (e) {
      setNavBusy(false)
      toast.error(safeMsg(e instanceof Error ? e.message : null))
    }
  }

  // resume the spinner if a job is still running after a page reload
  useEffect(() => {
    ;(['ai', 'amfi', 'nav'] as const).forEach((kind) => {
      getBenchmarkJob(id, kind)
        .then((job) => job.status === 'running' && void pollJob(kind, job))
        .catch(() => {})
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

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
    // timeline: per fund, first transaction -> latest NAV date (or today), with every txn
    const navTimes = data.holdings.map((h) => (h.nav_date ? new Date(h.nav_date).getTime() : 0))
    const end = Math.max(...navTimes, 0) || Date.now()
    const durations = data.holdings
      .map((h) => {
        const events = data.transactions
          .filter((t) => t.scheme_id === h.id && t.date && t.amount_inr != null)
          .map((t) => ({ t: new Date(t.date!).getTime(), amount: t.amount_inr! }))
        if (!events.length) return null
        const start = Math.min(...events.map((e) => e.t))
        return { label: h.scheme_name ?? 'Unknown', start, end: Math.max(end, start), events }
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => a.start - b.start)
    return { byCategory, bySubCategory, byAmc, flow, perf, durations }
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


  const aiPoints = (data.ai_notes ?? '')
    .split('\n')
    .map((l) => l.replace(/^\s*[*\-•]\s*(-\s*)?/, '').trim())
    .filter(Boolean)

  // latest NAV date across holdings (ISO strings sort lexicographically)
  const navDate =
    data.holdings.map((h) => h.nav_date).filter((d): d is string => !!d).sort().at(-1) ?? null

  const notesLong = (data.notes?.length ?? 0) > 300 || (data.notes?.split('\n').length ?? 0) > 6

  const gain = data.market_value - data.total_cost
  const pct = data.total_cost ? (gain / data.total_cost) * 100 : 0

  return (
    <AppShell
      title={data.name ?? 'User'}
      actions={
        <>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShareOpen(true)}
            title="Invite another account to view and edit this investor"
          >
            <Share2 className="size-4" /> Share
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={openNotes}
            title="Write advisory notes for this investor"
          >
            <NotebookPen className="size-4" /> {data.notes ? 'Edit notes' : 'Add notes'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={criticBusy}
            onClick={runCriticFindings}
            title="Analyse the holdings from the CAS and generate critic findings"
          >
            <TriangleAlert className="size-4" /> {criticBusy ? 'Analysing…' : 'Critic findings'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={searching || amfiBusy || navBusy}
            onClick={runBenchmarkSearch}
            title="Search the web for benchmark returns as of the NAV date"
          >
            <Sparkles className="size-4" /> {searching ? 'Searching…' : 'AI benchmark'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={searching || amfiBusy || navBusy}
            onClick={runAmfiBenchmark}
            title="Update benchmark returns from the AMFI performance report"
          >
            <Landmark className="size-4" /> {amfiBusy ? 'Updating…' : 'AMFI benchmark'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={searching || amfiBusy || navBusy}
            onClick={runNavRefresh}
            title="Retry fetching NAV, scheme details and benchmark data"
          >
            <RefreshCw className="size-4" /> {navBusy ? 'Fetching…' : 'Retry NAV data'}
          </Button>
          <Button size="sm" variant="outline" disabled={exporting !== null} onClick={() => runExport('pdf')}>
            <Download className="size-4" /> {exporting === 'pdf' ? 'Preparing…' : 'PDF'}
          </Button>
        </>
      }
    >
      <ShareDialog open={shareOpen} onClose={() => setShareOpen(false)} investorId={data.id} investorName={data.name} />
      <Link to="/app/users" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Main board
      </Link>

      <Card data-export>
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

      {navDate && (
        <div
          data-export
          className="flex w-fit items-center gap-2 rounded-md border border-amber-400/60 bg-amber-400/15 px-3 py-1.5 text-sm font-semibold text-amber-300"
        >
          <CalendarDays className="size-4" />
          NAV as of {fmtDate(navDate)}
        </div>
      )}

      <div data-export className="grid gap-4 sm:grid-cols-4">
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

      <div className="grid gap-4">
      <Card
        data-export
        className="border-2 border-red-500/70 bg-red-950/30 shadow-[0_0_24px_rgba(239,68,68,0.35)]"
      >
        <CardHeader className="border-b border-red-500/40 bg-red-500/10">
          <CardTitle className="flex items-center gap-2 text-red-400">
            <span className="relative flex size-3">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-500 opacity-75" />
              <span className="relative inline-flex size-3 rounded-full bg-red-500" />
            </span>
            <TriangleAlert className="size-5" />
            Critical findings
          </CardTitle>
          <CardDescription className="text-red-300/80">
            Issues that may be costing you money — review these first.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <ul className="list-disc space-y-3 pl-5 text-sm marker:text-red-500">
            <li>
              <span className="font-semibold text-red-400">Underperformance cost vs benchmark.</span> For each rated fund that
              trails its benchmark by more than {BAND.toFixed(2)} pp, loss = units held × (NAV had it grown at
              the benchmark return − actual NAV), over the whole period:
              <ul className="mt-1.5 space-y-1 text-muted-foreground">
                {charts.perf.map((p) => (
                  <li key={p.key}>
                    <span className="font-medium text-foreground">{p.label}:</span>{' '}
                    {p.shortfall > 0 ? (
                      <>
                        <span className="text-red-400">{inr(p.shortfall)}</span>
 across {p.shortfallFunds.length} fund
                        {p.shortfallFunds.length > 1 ? 's' : ''}
                        {' — largest: '}
                        {p.shortfallFunds[0].name} ({inr(p.shortfallFunds[0].loss)})
                      </>
                    ) : (
                      'no underperforming rated funds'
                    )}
                  </li>
                ))}
              </ul>
            </li>
            {(showAllNotes ? aiPoints : aiPoints.slice(0, NOTES_PREVIEW)).map((pt, i) => (
              <li key={i}>{pt}</li>
            ))}
          </ul>
          {aiPoints.length > NOTES_PREVIEW && (
            <Button
              size="sm"
              variant="ghost"
              className="mt-2"
              data-html2canvas-ignore
              onClick={() => setShowAllNotes((v) => !v)}
            >
              {showAllNotes ? 'Show less' : `More (${aiPoints.length - NOTES_PREVIEW})`}
            </Button>
          )}
        </CardContent>
      </Card>

      <Card data-html2canvas-ignore className="flex flex-col">
        <CardHeader>
          <CardTitle>Advisory notes</CardTitle>
          <CardDescription>Your own notes on this investor.</CardDescription>
        </CardHeader>
        <CardContent className="text-sm">
          {data.notes ? (
            <>
              <p className={`whitespace-pre-wrap break-words ${notesExpanded ? '' : 'line-clamp-6'}`}>
                {data.notes}
              </p>
              {notesLong && (
                <Button size="sm" variant="ghost" className="mt-2" onClick={() => setNotesExpanded((v) => !v)}>
                  {notesExpanded ? 'Show less' : 'More'}
                </Button>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">No notes yet.</p>
          )}
        </CardContent>
      </Card>
      </div>

      <NotesDialog
        open={notesOpen}
        initial={data.notes ?? ''}
        investorName={data.name}
        onClose={() => setNotesOpen(false)}
        onSave={saveNotes}
      />

           {charts.perf.map((p) => (
        <Card key={p.key} data-export>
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


      <div data-export className="grid gap-4 md:grid-cols-2">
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
            <DonutChart data={flagConcentration(charts.byAmc)} />
          </CardContent>
        </Card>
      </div>

      <Card data-export>
        <CardHeader>
          <CardTitle>Allocation by sub-category</CardTitle>
          <CardDescription>Share of current value in each scheme sub-category.</CardDescription>
        </CardHeader>
        <CardContent>
          <DonutChart data={flagConcentration(charts.bySubCategory)} />
        </CardContent>
      </Card>

      <Card data-export>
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

      <Card data-export>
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

      <Card data-export>
        <CardHeader>
          <CardTitle>Investment timeline</CardTitle>
          <CardDescription>
            When each fund was started and every buy / redemption since, oldest first. Hover for details.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TimelineChart rows={charts.durations} />
        </CardContent>
      </Card>

      <Card data-export>
        <CardHeader>
          <CardTitle>Monthly cash flow</CardTitle>
          <CardDescription>Money invested vs redeemed each month.</CardDescription>
        </CardHeader>
        <CardContent>
          <ColumnChart data={charts.flow} />
        </CardContent>
      </Card>

      <Card data-export>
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
                <TableHead className="text-right" title="Annualised return on the dated cash flows">XIRR</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.holdings.map((h) => {
                const flows = data.transactions
                  .filter((t) => t.scheme_id === h.id && t.date && t.amount_inr != null)
                  .map((t) => ({ t: new Date(t.date!).getTime(), amount: -t.amount_inr! }))
                if (h.market_value != null) {
                  flows.push({
                    t: h.nav_date ? new Date(h.nav_date).getTime() : Date.now(),
                    amount: h.market_value,
                  })
                }
                const x = xirr(flows)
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
                    <TableCell className={`text-right ${tone(x)}`}>{pctText(x)}</TableCell>
                  </TableRow>
                )
              })}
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
