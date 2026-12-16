import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowRight, FileText, FileUp, TrendingDown, TrendingUp, Users, Wallet } from 'lucide-react'
import { AppShell } from '@/components/AppShell'
import { compactInr, DonutChart, HBarChart, inr, PALETTE } from '@/components/charts'
import { Skeleton } from '@/components/ui/skeleton'
import { listDocuments, type DocumentItem } from '@/api/documents'
import { listInvestors, type InvestorSummary } from '@/api/investors'
import { useAuth } from '@/context/AuthContext'

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function Stat({ icon, label, value, sub, tone }: { icon: ReactNode; label: string; value: string; sub?: string; tone?: 'up' | 'down' }) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="flex items-center gap-2 text-muted-foreground">
        <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">{icon}</span>
        <span className="text-xs uppercase tracking-wider">{label}</span>
      </div>
      <p className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight">{value}</p>
      {sub && (
        <p className={`mt-1 text-sm ${tone === 'up' ? 'text-green-500' : tone === 'down' ? 'text-red-400' : 'text-muted-foreground'}`}>
          {sub}
        </p>
      )}
    </div>
  )
}

const STATUS_STYLE: Record<string, string> = {
  processed: 'bg-green-500/15 text-green-400',
  processing: 'bg-amber-500/15 text-amber-400',
  verified: 'bg-primary/15 text-primary',
  pending: 'bg-muted text-muted-foreground',
  failed: 'bg-red-500/15 text-red-400',
}


export function HomePage() {
  const { user, isLoading } = useAuth()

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

  return (
    <AppShell>
      <HomeContent name={user.name} email={user.email} />
    </AppShell>
  )
}

function HomeContent({ name, email }: { name: string; email: string }) {
  const [investors, setInvestors] = useState<InvestorSummary[] | null>(null)
  const [total, setTotal] = useState(0)
  const [docs, setDocs] = useState<DocumentItem[] | null>(null)
  const [docTotal, setDocTotal] = useState(0)

  useEffect(() => {
    listInvestors(1, 100).then((d) => { setInvestors(d.items); setTotal(d.total) }).catch(() => setInvestors([]))
    listDocuments(1, 100).then((d) => { setDocs(d.items); setDocTotal(d.total) }).catch(() => setDocs([]))
  }, [])

  const s = useMemo(() => {
    const list = investors ?? []
    const invested = list.reduce((a, i) => a + i.total_cost, 0)
    const value = list.reduce((a, i) => a + i.market_value, 0)
    const gain = value - invested
    const top = [...list].sort((a, b) => b.market_value - a.market_value).slice(0, 6)
    const topSum = top.reduce((a, i) => a + i.market_value, 0)
    const slices = top.map((i) => ({ label: i.name ?? 'Unnamed', value: i.market_value }))
    if (value - topSum > 0) slices.push({ label: 'Others', value: value - topSum })
    const funds = list.reduce((a, i) => a + i.holdings_count, 0)
    return { invested, value, gain, pct: invested ? (gain / invested) * 100 : 0, top, slices, funds }
  }, [investors])

  const byStatus = useMemo(() => {
    const m: Record<string, number> = {}
    ;(docs ?? []).forEach((d) => (m[d.status] = (m[d.status] ?? 0) + 1))
    return m
  }, [docs])

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const loading = investors === null
  const needsAttention = (docs ?? []).filter((d) => d.password_valid === false || d.status === 'failed')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Your desk</p>
          <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight">
            {greeting}, {name}
          </h1>
          <p className="text-muted-foreground">{email}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/app/documents" className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">
            <FileUp className="size-4" /> Upload statement
          </Link>
          <Link to="/app/users" className="inline-flex h-9 items-center gap-2 rounded-lg border px-4 text-sm font-medium">
            <Users className="size-4" /> Main board
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)
        ) : (
          <>
            <Stat icon={<Users className="size-4" />} label="Investors" value={String(total)} sub={`${s.funds} fund holdings`} />
            <Stat icon={<Wallet className="size-4" />} label="Total invested" value={compactInr(s.invested)} sub={inr(s.invested)} />
            <Stat icon={<TrendingUp className="size-4" />} label="Market value" value={compactInr(s.value)} sub={inr(s.value)} />
            <Stat
              icon={s.gain >= 0 ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
              label="Overall gain"
              value={`${s.gain >= 0 ? '+' : ''}${s.pct.toFixed(1)}%`}
              sub={`${s.gain >= 0 ? '+' : '-'}${inr(Math.abs(s.gain))}`}
              tone={s.gain >= 0 ? 'up' : 'down'}
            />
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Where the money sits">
          {loading ? <Skeleton className="h-48" /> : <DonutChart data={s.slices.map((x, i) => ({ ...x, color: PALETTE[i % PALETTE.length] }))} />}
        </Panel>
        <Panel title="Top investors · invested vs value" action={<Link to="/app/users" className="flex items-center gap-1 text-xs text-primary">View all <ArrowRight className="size-3" /></Link>}>
          {loading ? (
            <Skeleton className="h-48" />
          ) : (
            <HBarChart
              aLabel="Market value"
              bLabel="Invested"
              rows={s.top.map((i) => ({ label: i.name ?? 'Unnamed', a: i.market_value, b: i.total_cost }))}
            />
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Document pipeline">
          {docs === null ? (
            <Skeleton className="h-32" />
          ) : (
            <div className="space-y-3">
              <p className="text-3xl font-bold">{docTotal} <span className="text-sm font-normal text-muted-foreground">statements</span></p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(byStatus).map(([k, v]) => (
                  <span key={k} className={`rounded-full px-2.5 py-1 text-xs capitalize ${STATUS_STYLE[k] ?? ''}`}>{v} {k}</span>
                ))}
              </div>
              {needsAttention.length > 0 && (
                <Link to="/app/documents" className="block rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
                  {needsAttention.length} document{needsAttention.length > 1 ? 's need' : ' needs'} attention — wrong password or failed.
                </Link>
              )}
            </div>
          )}
        </Panel>
        <div className="lg:col-span-2">
          <Panel title="Recent uploads" action={<Link to="/app/documents" className="flex items-center gap-1 text-xs text-primary">Documents <ArrowRight className="size-3" /></Link>}>
            {docs === null ? (
              <Skeleton className="h-32" />
            ) : docs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No statements yet. Upload a CAS PDF to get started.</p>
            ) : (
              <ul className="divide-y">
                {docs.slice(0, 5).map((d) => (
                  <li key={d.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{d.original_filename ?? d.id}</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(d.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-xs capitalize ${STATUS_STYLE[d.status] ?? ''}`}>{d.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}
