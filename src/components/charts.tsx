// Small dependency-free SVG charts.
import { useState, type MouseEvent } from 'react'

export const PALETTE = [
  '#b39d6b',
  '#8a7648',
  '#e6d5a8',
  '#6C5E40',
  '#c9a66b',
  '#a08c5a',
  '#d8c48f',
  '#7d6a3f',
]

export const inr = (n: number | null | undefined) =>
  n == null
    ? '—'
    : new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }).format(n)

export const compactInr = (n: number) =>
  '₹' +
  new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

// Instant tooltip (the native SVG <title> tooltip waits ~1s before showing).
function useTip() {
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null)
  const bind = (text: string) => ({
    onMouseEnter: (e: MouseEvent) => setTip({ x: e.clientX, y: e.clientY, text }),
    onMouseMove: (e: MouseEvent) => setTip({ x: e.clientX, y: e.clientY, text }),
    onMouseLeave: () => setTip(null),
  })
  const node = tip ? (
    <div
      className="pointer-events-none fixed z-50 rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
      style={{ left: tip.x + 12, top: tip.y + 12 }}
    >
      {tip.text}
    </div>
  ) : null
  return { bind, node }
}

export type Slice = { label: string; value: number; color?: string }

export function DonutChart({ data, size = 180 }: { data: Slice[]; size?: number }) {
  const { bind, node } = useTip()
  const total = data.reduce((s, d) => s + d.value, 0)
  if (total <= 0) return <p className="text-sm text-muted-foreground">No data</p>

  const r = size / 2 - 14
  const c = 2 * Math.PI * r
  let offset = 0

  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img">
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {data.map((d, i) => {
            const len = (d.value / total) * c
            const el = (
              <circle
                key={d.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={d.color ?? PALETTE[i % PALETTE.length]}
                strokeWidth={28}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                {...bind(`${d.label}: ${inr(d.value)} (${((d.value / total) * 100).toFixed(1)}%)`)}
              />
            )
            offset += len
            return el
          })}
        </g>
      </svg>
      <ul className="space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2">
            <span
              className="size-3 rounded-sm"
              style={{ background: d.color ?? PALETTE[i % PALETTE.length] }}
            />
            <span>{d.label}</span>
            <span className="text-muted-foreground">
              {((d.value / total) * 100).toFixed(1)}%
            </span>
          </li>
        ))}
      </ul>
      {node}
    </div>
  )
}

export type BarRow = { label: string; a: number; b?: number }

// Horizontal bars. `a` is the main value; optional `b` is a lighter comparison bar.
export function HBarChart({
  rows,
  aLabel,
  bLabel,
}: {
  rows: BarRow[]
  aLabel: string
  bLabel?: string
}) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.a, r.b ?? 0]))
  return (
    <div className="space-y-3">
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <i className="size-2.5 rounded-sm" style={{ background: PALETTE[0] }} />
          {aLabel}
        </span>
        {bLabel ? <span className="ml-auto">Value / {bLabel}</span> : null}
        {bLabel ? (
          <span className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-sm bg-muted-foreground/40" />
            {bLabel}
          </span>
        ) : null}
      </div>
      {rows.map((r) => (
        <div key={r.label} className="space-y-1">
          <div className="flex justify-between gap-3 text-xs">
            <span className="truncate" title={r.label}>
              {r.label}
            </span>
            <span className="shrink-0 text-muted-foreground">
              {inr(r.a)}
              {r.b != null ? ` / ${inr(r.b)}` : ''}
            </span>
          </div>
          <div className="h-2.5 rounded bg-muted">
            <div
              className="h-full rounded"
              style={{ width: `${(r.a / max) * 100}%`, background: PALETTE[0] }}
            />
          </div>
          {r.b != null ? (
            <div className="h-1.5 rounded bg-muted">
              <div
                className="h-full rounded bg-muted-foreground/40"
                style={{ width: `${(r.b / max) * 100}%` }}
              />
            </div>
          ) : null}
        </div>
      ))}
    </div>
  )
}

export type ColumnPoint = { label: string; invested: number; redeemed: number }

// Vertical grouped columns: money in (green) vs money out (red) per period.
export function ColumnChart({ data }: { data: ColumnPoint[] }) {
  const { bind, node } = useTip()
  if (!data.length) return <p className="text-sm text-muted-foreground">No transactions</p>
  const H = 160
  const colW = 34
  const W = Math.max(data.length * colW, 300)
  const max = Math.max(1, ...data.flatMap((d) => [d.invested, d.redeemed]))
  const h = (v: number) => (v / max) * H

  return (
    <div className="overflow-x-auto">
      <svg width={W} height={H + 28} role="img">
        {data.map((d, i) => {
          const x = i * colW + 4
          return (
            <g key={d.label}>
              <rect
                x={x}
                y={H - h(d.invested)}
                width={11}
                height={h(d.invested)}
                rx={2}
                fill="#16a34a"
                {...bind(`${d.label} invested: ${inr(d.invested)}`)}
              />
              <rect
                x={x + 13}
                y={H - h(d.redeemed)}
                width={11}
                height={h(d.redeemed)}
                rx={2}
                fill="#e11d48"
                {...bind(`${d.label} redeemed: ${inr(d.redeemed)}`)}
              />
              {i % Math.ceil(data.length / 12) === 0 ? (
                <text x={x + 12} y={H + 16} textAnchor="middle" fontSize={9} fill="currentColor" opacity={0.6}>
                  {d.label}
                </text>
              ) : null}
            </g>
          )
        })}
        <line x1={0} x2={W} y1={H} y2={H} stroke="currentColor" opacity={0.15} />
      </svg>
      <div className="mt-1 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[#16a34a]" />Invested</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-[#e11d48]" />Redeemed</span>
        <span>Peak {compactInr(max)}</span>
      </div>
      {node}
    </div>
  )
}

export type TimelineEvent = { t: number; amount: number }
export type TimelineRow = { label: string; start: number; end: number; events: TimelineEvent[] }

const fmtSpan = (ms: number) => {
  const days = Math.round(ms / 86400000)
  const y = Math.floor(days / 365)
  const m = Math.floor((days % 365) / 30)
  return [y ? `${y}y` : '', m || !y ? `${m}m` : ''].filter(Boolean).join(' ')
}
const fmtDay = (t: number) =>
  new Date(t).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

// Gantt-style timeline: one row per fund on a shared date axis. The bar spans
// first transaction -> end; dots are buys (green) and redemptions (red), sized by amount.
export function TimelineChart({ rows }: { rows: TimelineRow[] }) {
  const { bind, node } = useTip()
  if (!rows.length) return <p className="text-sm text-muted-foreground">No transactions</p>

  const LABEL_W = 170
  const ROW_H = 34
  const AXIS_H = 26
  const W = 760
  const plotW = W - LABEL_W - 16
  const min = Math.min(...rows.map((r) => r.start))
  const max = Math.max(...rows.map((r) => r.end), min + 86400000)
  const x = (t: number) => LABEL_W + ((t - min) / (max - min)) * plotW
  const maxAmt = Math.max(1, ...rows.flatMap((r) => r.events.map((e) => Math.abs(e.amount))))

  // year gridlines
  const ticks: number[] = []
  for (let y = new Date(min).getFullYear() + 1; new Date(y, 0, 1).getTime() < max; y++)
    ticks.push(new Date(y, 0, 1).getTime())

  const H = rows.length * ROW_H + AXIS_H
  return (
    <div className="overflow-x-auto">
      <svg width={W} height={H} role="img">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={0} y2={H - AXIS_H} stroke="currentColor" strokeOpacity={0.12} />
            <text x={x(t)} y={H - 8} textAnchor="middle" className="fill-muted-foreground text-[10px]">
              {new Date(t).getFullYear()}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const cy = i * ROW_H + ROW_H / 2
          const label = r.label.length > 26 ? `${r.label.slice(0, 25)}…` : r.label
          return (
            <g key={r.label + i}>
              <text x={0} y={cy + 4} className="fill-foreground text-[11px]">
                {label}
              </text>
              <rect
                x={x(r.start)}
                y={cy - 5}
                width={Math.max(3, x(r.end) - x(r.start))}
                height={10}
                rx={5}
                fill={PALETTE[i % PALETTE.length]}
                fillOpacity={0.55}
                {...bind(`${r.label}: held ${fmtSpan(r.end - r.start)}, since ${fmtDay(r.start)}`)}
              />
              {r.events.map((e, j) => (
                <circle
                  key={j}
                  cx={x(e.t)}
                  cy={cy}
                  r={2.5 + (Math.abs(e.amount) / maxAmt) * 4}
                  fill={e.amount >= 0 ? '#4ade80' : '#f87171'}
                  stroke="#000"
                  strokeOpacity={0.35}
                  {...bind(`${e.amount >= 0 ? 'Invested' : 'Redeemed'} ${inr(Math.abs(e.amount))} on ${fmtDay(e.t)}`)}
                />
              ))}
            </g>
          )
        })}
      </svg>
      <div className="mt-1 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-green-400" /> Invested</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-red-400" /> Redeemed</span>
        <span>Dot size = amount</span>
      </div>
      {node}
    </div>
  )
}
