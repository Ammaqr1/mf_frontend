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
