import type { jsPDF as JsPDF } from 'jspdf'
import logoUrl from '@/assets/logo.png'
import sansUrl from '@/assets/fonts/Poppins-Light.ttf?url'
import serifUrl from '@/assets/fonts/AbrilFatface-Regular.ttf?url'
import type { Holding, Transaction } from '@/api/investors'
import { PALETTE } from '@/components/charts'

// color: hex override, e.g. the red concentration shades from the Investor Details page
type Slice = { label: string; value: number; color?: string }
type Bucket = 'Outperformed' | 'In-line' | 'Underperformed'
export type PerfInput = {
  label: string
  value: Record<Bucket, number>
  rated: number
  notRated: number
  shortfall: number
  shortfallFunds: { name: string; diff: number; loss: number }[]
}
export type ReportInput = {
  investor: string
  navDate: string | null
  holdings: Holding[]
  transactions: Transaction[]
  byAmc: Slice[]
  byCategory: Slice[]
  bySubCategory: Slice[]
  perf: PerfInput[]
  aiPoints: string[]
  band: number
  versus: { name: string; benchmark: string | null; fund: (number | null)[]; bench: (number | null)[] }[]
}

// Square League look, matching the reference portfolio review.
const C = {
  bg: [17, 17, 17],
  card: [30, 28, 22],
  dark: [240, 236, 224],
  gold: [179, 157, 107],
  grey: [184, 174, 144],
  line: [66, 60, 46],
  onGold: [17, 17, 17],
} as const
const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
// Investor Details pie palette (same source as the on-screen DonutChart)
const PIE = PALETTE.map(hexRgb)
// Critical findings card, matching the red card on the Investor Details page
// (Tailwind red-* tones pre-blended over the dark page background)
const RED = {
  glow: [[30, 17, 17], [42, 19, 19], [60, 22, 22]],
  card: [33, 15, 15],
  head: [54, 20, 20],
  border: [172, 53, 53],
  rule: [110, 35, 35],
  title: [248, 113, 113],
  sub: [205, 135, 135],
  dot: [239, 68, 68],
  ring: [120, 30, 30],
} as const
const BUCKET_RGB: Record<Bucket, readonly number[]> = {
  Outperformed: [22, 163, 74],
  'In-line': [212, 160, 23],
  Underperformed: [225, 29, 72],
}

const W = 595.28
const H = 841.89
const M = 56

const num = (n: number, d = 2) => n.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })
const pct = (v: number, total: number) => (total > 0 ? (v / total) * 100 : 0)
const p2 = (v: number) => `${v.toFixed(2)}%`
const fmtDate = (t: number | null) =>
  t == null ? '—' : new Date(t).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }).replace(/ /g, '-')

async function loadPng(url: string): Promise<string> {
  const img = new Image()
  img.src = url
  await img.decode()
  const c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  c.getContext('2d')!.drawImage(img, 0, 0)
  return c.toDataURL('image/png')
}

async function loadFontB64(url: string): Promise<string> {
  const buf = new Uint8Array(await (await fetch(url)).arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(bin)
}

export async function exportPortfolioReview(r: ReportInput) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const logo = await loadPng(logoUrl)
  const [sansB64, serifB64] = await Promise.all([loadFontB64(sansUrl), loadFontB64(serifUrl)])
  doc.addFileToVFS('Poppins-Light.ttf', sansB64)
  doc.addFont('Poppins-Light.ttf', 'SLSans', 'normal')
  doc.addFileToVFS('AbrilFatface-Regular.ttf', serifB64)
  doc.addFont('AbrilFatface-Regular.ttf', 'SLSerif', 'normal')
  const rgb = (c: readonly number[]) => c as [number, number, number]
  const fill = (c: readonly number[]) => doc.setFillColor(...rgb(c))
  const ink = (c: readonly number[]) => doc.setTextColor(...rgb(c))
  const stroke = (c: readonly number[]) => doc.setDrawColor(...rgb(c))

  const pageBg = () => {
    fill(C.bg)
    doc.rect(0, 0, W, H, 'F')
  }
  // "SQUARE LEAGUE" wordmark, centred at cx
  const wordmark = (cx: number, y: number, size: number, light = false) => {
    const sq = 'SQUARE '
    const fs = size * 1.15
    doc.setFontSize(fs)
    doc.setFont('SLSans', 'normal')
    const w1 = doc.getTextWidth(sq)
    doc.setFont('SLSerif', 'normal')
    const w2 = doc.getTextWidth('LEAGUE')
    const icon = fs * 1.05
    const gap = fs * 0.3
    let x = cx - (w1 + w2 + gap + icon) / 2
    ink(light ? C.onGold : C.dark)
    doc.setFont('SLSans', 'normal')
    doc.text(sq, x, y)
    x += w1
    doc.setFont('SLSerif', 'normal')
    doc.text('LEAGUE', x, y)
    x += w2 + gap
    doc.addImage(logo, 'PNG', x, y - icon * 0.85, icon, icon)
  }
  const chrome = () => {
    pageBg()
    wordmark(W / 2, 36, 11)
    wordmark(W / 2, H - 26, 9)
    ink(C.dark)
  }
  const newPage = (title: string) => {
    doc.addPage()
    chrome()
    ink(C.dark)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(26)
    doc.text(title, W / 2, 84, { align: 'center' })
    return 112
  }

  // ---------- cover ----------
  pageBg()
  wordmark(W / 2, 90, 26)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  ink(C.dark)
  ink(C.dark)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(64)
  doc.text('PORTFOLIO', W / 2, 290, { align: 'center' })
  ink(C.gold)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(44)
  doc.text('Review', W / 2, 340, { align: 'center' })
  doc.setFontSize(16)
  const nameW = doc.getTextWidth(r.investor.toUpperCase()) + 40
  stroke(C.gold)
  doc.setLineWidth(1.6)
  doc.roundedRect(W / 2 - nameW / 2, 500, nameW, 38, 8, 8, 'S')
  ink(C.dark)
  doc.text(r.investor.toUpperCase(), W / 2, 524, { align: 'center' })
  doc.setFontSize(12)
  doc.text('www.squareleague.in', W / 2, 568, { align: 'center' })
  if (r.navDate) {
    ink(C.grey)
    doc.setFontSize(9)
    doc.text(`Valuation as on ${fmtDate(new Date(r.navDate).getTime())}`, W / 2, 590, { align: 'center' })
  }

  // ---------- derived numbers ----------
  const total = r.byAmc.reduce((s, d) => s + d.value, 0)
  const top = r.byAmc[0]
  const topPct = top ? pct(top.value, total) : 0
  const amcList = r.byAmc.map((a) => `${a.label} at ${p2(pct(a.value, total))}`)
  const join = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')}, and ${xs.at(-1)}` : (xs[0] ?? ''))
  const catText = r.byCategory.map((c) => `${p2(pct(c.value, total))} in ${c.label}`)
  const subText = r.bySubCategory.map((c) => `${p2(pct(c.value, total))} in ${c.label}`)
  const hasDefensive = r.byCategory.some((c) => /debt|hybrid|liquid/i.test(c.label))
  const topSub = r.bySubCategory[0]
  const perfPct = (p: PerfInput) => ({
    out: pct(p.value.Outperformed, p.rated),
    mid: pct(p.value['In-line'], p.rated),
    under: pct(p.value.Underperformed, p.rated),
  })
  const rated = r.perf.filter((p) => p.rated > 0)

  // lead: bold red heading; subs: indented "label: text" lines
  type Finding = { lead?: string; text: string; subs?: [string, string][] }
  const findings: Finding[] = [
    // first item mirrors the Investor Details card
    {
      lead: 'Underperformance cost vs benchmark.',
      text: `For each rated fund that trails its benchmark by more than ${r.band.toFixed(2)} pp, loss = units held x (NAV had it grown at the benchmark return - actual NAV), over the whole period:`,
      subs: r.perf.map((p) => [
        `${p.label}:`,
        p.shortfall > 0
          ? `Rs. ${num(p.shortfall, 0)} across ${p.shortfallFunds.length} fund${p.shortfallFunds.length > 1 ? 's' : ''} - largest: ${p.shortfallFunds[0].name} (Rs. ${num(p.shortfallFunds[0].loss, 0)})`
          : 'no underperforming rated funds',
      ]),
    },
  ]
  if (r.byAmc.length > 5)
    findings.push({
      lead: 'Too many fund houses.',
      text: `The portfolio is spread across ${r.byAmc.length} AMCs, above the ideal limit of five. More fund houses add tracking effort without improving diversification.`,
    })
  if (top && topPct > 30)
    findings.push({
      lead: 'AMC concentration.',
      text: `${top.label} alone holds ${p2(topPct)} of the portfolio, so the portfolio depends heavily on a single fund house.`,
    })
  if (topSub && pct(topSub.value, total) > 30)
    findings.push({
      lead: 'Sub-category concentration.',
      text: `${p2(pct(topSub.value, total))} of the portfolio is in a single sub-category: ${topSub.label}.`,
    })
  if (!hasDefensive)
    findings.push({
      lead: 'No defensive allocation.',
      text: 'The portfolio has no debt or hybrid allocation, so there is no defensive cushion against sharp equity market corrections.',
    })
  rated.forEach((p) => {
    const q = perfPct(p)
    findings.push({
      lead: `${p.label} performance.`,
      text: `${p2(q.under)} of the rated portfolio underperformed its benchmark, ${p2(q.out)} outperformed and ${p2(q.mid)} performed in line.`,
    })
  })
  r.aiPoints.forEach((pt) => findings.push({ text: pt }))

  // ---------- text helpers ----------
  let y = 0
  const room = (h: number, title: string) => {
    if (y + h > H - 60) y = newPage(title)
  }
  const para = (text: string, title: string, size = 11) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(size)
    ink(C.dark)
    const lines = doc.splitTextToSize(text, W - M * 2) as string[]
    for (const l of lines) {
      room(size * 1.5, title)
      doc.text(l, M, y, { maxWidth: W - M * 2 })
      y += size * 1.5
    }
    y += 6
  }
  const heading = (text: string, title: string) => {
    room(40, title)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    ink(C.dark)
    doc.text(text, M, y)
    y += 20
  }

  // ---------- critical findings ----------
  {
    const CX = M - 20 // card left edge
    const CW = W - CX * 2
    const TX = CX + 34 // text left edge (bullet sits at CX + 22)
    const TW = CX + CW - 20 - TX
    const HEAD = 58 // header band height
    const TOP = 100
    const BOTTOM = H - 58
    const LH = 14.5 // body line height
    const SUB_IN = 12 // sub-line indent
    // measure each finding once; lines are drawn later in the same fonts
    const laid = findings.map((f) => {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10.5)
      const body = doc.splitTextToSize(f.text, TW) as string[]
      const subs = (f.subs ?? []).map(([label, text]) => {
        doc.setFont('helvetica', 'bold')
        const lw = doc.getTextWidth(`${label} `)
        doc.setFont('helvetica', 'normal')
        // first line starts after the bold label
        const first = doc.splitTextToSize(text, TW - SUB_IN - lw) as string[]
        const rest = first.length > 1 ? (doc.splitTextToSize(first.slice(1).join(' '), TW - SUB_IN) as string[]) : []
        return { label, lw, lines: [first[0], ...rest] }
      })
      const h = (f.lead ? LH + 1 : 0) + body.length * LH + subs.reduce((s, x) => s + x.lines.length * 13, 0) + (subs.length ? 4 : 0) + 12
      return { f, body, subs, h }
    })
    // paginate: as many findings per card as fit between TOP and BOTTOM
    const pages: (typeof laid)[] = [[]]
    let used = HEAD + 22
    laid.forEach((it) => {
      if (pages.at(-1)!.length && TOP + used + it.h + 10 > BOTTOM) {
        pages.push([])
        used = HEAD + 22
      }
      pages.at(-1)!.push(it)
      used += it.h
    })

    pages.forEach((items, pi) => {
      newPage('')
      const ch = HEAD + 22 + items.reduce((s, it) => s + it.h, 0) + 2
      // red glow, then the card
      ;[8, 5, 2.5].forEach((g, i) => {
        fill(RED.glow[i])
        doc.roundedRect(CX - g, TOP - g, CW + g * 2, ch + g * 2, 10 + g, 10 + g, 'F')
      })
      fill(RED.card)
      doc.roundedRect(CX, TOP, CW, ch, 10, 10, 'F')
      // header band (rounded top, square bottom)
      fill(RED.head)
      doc.roundedRect(CX, TOP, CW, HEAD, 10, 10, 'F')
      doc.rect(CX, TOP + HEAD - 12, CW, 12, 'F')
      stroke(RED.rule)
      doc.setLineWidth(0.8)
      doc.line(CX, TOP + HEAD, CX + CW, TOP + HEAD)
      stroke(RED.border)
      doc.setLineWidth(2)
      doc.roundedRect(CX, TOP, CW, ch, 10, 10, 'S')
      // live dot + warning triangle + title
      fill(RED.ring)
      doc.circle(CX + 20, TOP + 22, 6.5, 'F')
      fill(RED.dot)
      doc.circle(CX + 20, TOP + 22, 3.8, 'F')
      const tx = CX + 34
      fill(RED.title)
      doc.triangle(tx, TOP + 29, tx + 16, TOP + 29, tx + 8, TOP + 14, 'F')
      ink(RED.head)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.text('!', tx + 8, TOP + 27.5, { align: 'center' })
      ink(RED.title)
      doc.setFontSize(17)
      doc.text(`CRITICAL FINDINGS${pi ? ' (continued)' : ''}`, tx + 24, TOP + 28)
      ink(RED.sub)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      doc.text('Issues that may be costing you money - review these first.', CX + 14, TOP + 47)

      let yy = TOP + HEAD + 24
      items.forEach(({ f, body, subs }) => {
        fill(RED.dot)
        doc.circle(CX + 22, yy - 3.6, 2.6, 'F')
        if (f.lead) {
          ink(RED.title)
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(11)
          doc.text(f.lead, TX, yy)
          yy += LH + 1
        }
        ink(C.dark)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(10.5)
        body.forEach((l) => {
          doc.text(l, TX, yy)
          yy += LH
        })
        if (subs.length) yy += 4
        doc.setFontSize(9.5)
        subs.forEach((s) => {
          s.lines.forEach((l, i) => {
            if (i === 0) {
              ink(C.dark)
              doc.setFont('helvetica', 'bold')
              doc.text(s.label, TX + SUB_IN, yy)
            }
            ink(/^Rs\./.test(s.lines[0]) ? RED.title : C.grey) // a shortfall amount reads in red
            doc.setFont('helvetica', 'normal')
            doc.text(l, TX + SUB_IN + (i === 0 ? s.lw : 0), yy)
            yy += 13
          })
        })
        yy += 12
      })
    })
  }

  // ---------- comments ----------
  y = newPage('Comments')
  heading('AMC Allocation', 'Comments')
  para(
    `The portfolio is spread across ${r.byAmc.length} Asset Management Compan${r.byAmc.length === 1 ? 'y' : 'ies'} (AMCs). The allocation is ${join(amcList)}.` +
      (r.byAmc.length > 5 ? ' Having more than five AMCs makes the portfolio over-diversified and harder to track and manage.' : '') +
      (topPct > 30 ? ` At the same time, ${p2(topPct)} of the portfolio sits with a single AMC, which creates a heavy dependence on one fund house. We should look at bringing this to a more balanced level.` : ''),
    'Comments',
  )
  y += 8
  heading('Category Allocation', 'Comments')
  para(
    `By category, the portfolio holds ${join(catText)}.` +
      (hasDefensive ? '' : ' There is no allocation to debt or hybrid funds, so the portfolio has no defensive cushion to absorb sharp equity market corrections and no ready source of liquidity for short-term needs.'),
    'Comments',
  )
  y += 8
  heading('Subcategory Allocation', 'Comments')
  para(`By sub-category, the portfolio holds ${join(subText)}.` + (topSub && pct(topSub.value, total) > 30 ? ` The biggest concern is the concentration in ${topSub.label}, which can behave very differently from the broader market for long periods.` : ''), 'Comments')
  y += 8
  heading('Fund Performance Review', 'Comments')
  if (rated.length) {
    para(
      rated
        .map((p) => {
          const q = perfPct(p)
          return `Over ${p.label}, ${p2(q.out)} of the rated portfolio outperformed its benchmark, ${p2(q.mid)} performed in line, and ${p2(q.under)} underperformed.`
        })
        .join(' ') +
        (rated.at(-1)!.shortfallFunds[0] ? ` The largest shortfall comes from ${rated.at(-1)!.shortfallFunds[0].name}.` : ''),
      'Comments',
    )
  } else para('No scheme has a complete track record and benchmark data yet, so performance could not be rated.', 'Comments')

  // ---------- fund holdings ----------
  y = newPage('FUND HOLDINGS')
  const lastTxn = new Map<string, number>()
  r.transactions.forEach((t) => {
    if (!t.date) return
    const ms = new Date(t.date).getTime()
    if (ms > (lastTxn.get(t.scheme_id) ?? 0)) lastTxn.set(t.scheme_id, ms)
  })
  const cols = { name: M - 20, date: 340, cost: 440, val: W - M + 20 } // right edges for numbers
  const header = () => {
    fill(C.gold)
    doc.rect(M - 28, y - 16, W - (M - 28) * 2, 30, 'F')
    ink(C.onGold)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text('Fund Name', cols.name + 6, y + 3)
    doc.text('Date*', cols.date, y + 3, { align: 'center' })
    doc.text('Cost Value (INR)', cols.cost + 30, y + 3, { align: 'right' })
    doc.text('Market Value (INR)', cols.val, y + 3, { align: 'right' })
    y += 28
  }
  header()
  let tc = 0
  let tv = 0
  r.holdings.forEach((h) => {
    const name = `${h.scheme_name ?? 'Unknown'}${h.folio_no ? ` (Folio ${h.folio_no})` : ''}`
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    const lines = doc.splitTextToSize(name, 235) as string[]
    const rh = Math.max(24, lines.length * 12 + 10)
    if (y + rh > H - 90) {
      y = newPage('FUND HOLDINGS')
      header()
    }
    ink(C.dark)
    lines.forEach((l, i) => doc.text(l, cols.name + 6, y + i * 12))
    doc.text(fmtDate(lastTxn.get(h.id) ?? null), cols.date, y, { align: 'center' })
    doc.text(num(h.total_cost ?? 0), cols.cost + 30, y, { align: 'right' })
    doc.text(num(h.market_value ?? 0), cols.val, y, { align: 'right' })
    tc += h.total_cost ?? 0
    tv += h.market_value ?? 0
    stroke(C.line)
    doc.setLineWidth(0.5)
    doc.line(M - 28, y + rh - 14, W - M + 28, y + rh - 14)
    y += rh
  })
  fill(C.gold)
  doc.rect(M - 28, y - 14, W - (M - 28) * 2, 26, 'F')
  ink(C.onGold)
  doc.setFont('helvetica', 'bold')
  doc.text('Total', cols.date - 60, y + 3, { align: 'right' })
  doc.text(num(tc), cols.cost + 30, y + 3, { align: 'right' })
  doc.text(num(tv), cols.val, y + 3, { align: 'right' })
  y += 40
  ink(C.grey)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  const note = r.navDate
    ? `Market values as on ${fmtDate(new Date(r.navDate).getTime())} (NAV date per CAS). The "Date" column indicates the date of last transaction, not the valuation date.`
    : 'The "Date" column indicates the date of last transaction.'
  doc.text(doc.splitTextToSize(note, W - M * 2) as string[], M - 20, H - 70)
  doc.text('*Date of last investment    Source: CAS Statement', W - M + 20, H - 52, { align: 'right' })

  // ---------- pies ----------
  const wedge = (cx: number, cy: number, rad: number, a0: number, a1: number, col: readonly number[]) => {
    const steps = Math.max(2, Math.ceil(((a1 - a0) / (Math.PI * 2)) * 90))
    const pts: [number, number][] = [[cx, cy]]
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps
      pts.push([cx + rad * Math.sin(a), cy - rad * Math.cos(a)])
    }
    const segs = pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]])
    fill(col)
    stroke(C.bg)
    doc.setLineWidth(1.5)
    doc.lines(segs, pts[0][0], pts[0][1], [1, 1], 'FD', true)
  }
  const pie = (cx: number, cy: number, rad: number, data: Slice[]) => {
    const sum = data.reduce((s, d) => s + d.value, 0)
    if (sum <= 0) return
    let a = 0
    const labels: { side: 1 | -1; ly: number; ax: number; ay: number; text: string; col: number[] }[] = []
    data.forEach((d, i) => {
      const sweep = (d.value / sum) * Math.PI * 2
      // same color the on-screen DonutChart gives this slice
      const col = d.color ? hexRgb(d.color) : PIE[i % PIE.length]
      if (data.length === 1) {
        fill(col)
        doc.circle(cx, cy, rad, 'F')
      } else wedge(cx, cy, rad, a, a + sweep, col)
      const mid = a + sweep / 2
      const side: 1 | -1 = Math.sin(mid) >= 0 ? 1 : -1
      labels.push({ side, ly: cy - (rad + 22) * Math.cos(mid), ax: cx + rad * Math.sin(mid), ay: cy - rad * Math.cos(mid), text: `${d.label}|${p2((d.value / sum) * 100)}`, col })
      a += sweep
    })
    // nudge labels on each side so they do not overlap
    for (const side of [1, -1] as const) {
      const ls = labels.filter((l) => l.side === side).sort((p, q) => p.ly - q.ly)
      for (let i = 1; i < ls.length; i++) if (ls[i].ly - ls[i - 1].ly < 34) ls[i].ly = ls[i - 1].ly + 34
    }
    labels.forEach((l) => {
      const [name, v] = l.text.split('|')
      const tx = cx + l.side * (rad + 40)
      stroke(C.line)
      doc.setLineWidth(0.6)
      doc.line(l.ax, l.ay, tx, l.ly)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.5)
      const nl = doc.splitTextToSize(name, 110) as string[]
      const bw = Math.max(...nl.map((s) => doc.getTextWidth(s)), doc.getTextWidth(v)) + 22
      const bh = (nl.length + 1) * 11 + 6
      const bx = l.side === 1 ? tx : tx - bw
      fill(C.card)
      stroke(C.line)
      doc.rect(bx, l.ly - bh / 2, bw, bh, 'FD')
      fill(l.col) // swatch keyed to the slice, like the on-screen legend
      doc.rect(bx + 5, l.ly - bh / 2 + 5, 7, 7, 'F')
      ink(C.dark)
      nl.forEach((s, i) => doc.text(s, bx + 16, l.ly - bh / 2 + 12 + i * 11))
      doc.text(v, bx + 16, l.ly - bh / 2 + 12 + nl.length * 11)
    })
  }
  const pieHeader = (t: string, yy: number) => {
    ink(C.dark)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(15)
    doc.text(t, W / 2, yy, { align: 'center' })
  }

  newPage('')
  pieHeader('AMC BIFURCATION W.R.T. PORTFOLIO WEIGHTAGE', 84)
  pie(W / 2, 250, 105, r.byAmc)
  pieHeader('CATEGORY BIFURCATION W.R.T. PORTFOLIO WEIGHTAGE', 480)
  pie(W / 2, 650, 105, r.byCategory)

  newPage('')
  pieHeader('SUB CATEGORY BIFURCATION W.R.T. PORTFOLIO WEIGHTAGE', 84)
  pie(W / 2, 250, 105, r.bySubCategory)

  // ---------- performance ----------
  newPage('')
  ink(C.dark)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(26)
  doc.text('FUND PERFORMANCE', W / 2, 84, { align: 'center' })
  // compact pie with a legend underneath (two sit side by side per horizon)
  const miniPie = (cx: number, cy: number, rad: number, data: { label: string; value: number; color: readonly number[] }[]) => {
    const sum = data.reduce((t, d) => t + d.value, 0)
    if (sum <= 0) return
    let a = 0
    data.forEach((d) => {
      const sweep = (d.value / sum) * Math.PI * 2
      if (data.length === 1) {
        fill(d.color)
        doc.circle(cx, cy, rad, 'F')
      } else wedge(cx, cy, rad, a, a + sweep, d.color)
      a += sweep
    })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    data.forEach((d, i) => {
      const ly = cy + rad + 20 + i * 14
      fill(d.color)
      doc.rect(cx - 70, ly - 7, 8, 8, 'F')
      ink(C.dark)
      doc.text(`${d.label}  ${p2((d.value / sum) * 100)}`, cx - 58, ly)
    })
  }
  r.perf.forEach((p, i) => {
    const y0 = 128 + i * 212
    ink(C.dark)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(17)
    doc.text(`${p.label.replace('Y', '')} YEAR`, W / 2, y0, { align: 'center' })
    doc.setFontSize(9.5)
    doc.text('Performance buckets (rated funds)', W / 4 + 10, y0 + 20, { align: 'center' })
    doc.text('Rated vs not rated', (W * 3) / 4 - 10, y0 + 20, { align: 'center' })
    const buckets = (Object.keys(p.value) as Bucket[])
      .filter((b) => p.value[b] > 0)
      .map((b) => ({ label: b === 'In-line' ? 'Moderate (in-line)' : b, value: p.value[b], color: BUCKET_RGB[b] }))
    const rn = [
      { label: 'Rated', value: p.rated, color: C.gold },
      { label: 'Not rated', value: p.notRated, color: [107, 114, 128] as const },
    ].filter((d) => d.value > 0)
    if (buckets.length) miniPie(W / 4 + 10, y0 + 78, 48, buckets)
    else {
      doc.setFont('helvetica', 'normal')
      ink(C.grey)
      doc.text('No rated funds', W / 4 + 10, y0 + 78, { align: 'center' })
    }
    miniPie((W * 3) / 4 - 10, y0 + 78, 48, rn)
  })
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7.5)
  ink(C.dark)
  doc.text(
    doc.splitTextToSize(
      `Performance reflects each scheme's return against its benchmark over the stated period. Outperformed and Underperformed mean beating or trailing the benchmark by more than ${r.band.toFixed(2)} percentage point; Moderate (In-line) means within ±${r.band.toFixed(2)} percentage point. A scheme is rated only if both its own return and its benchmark return are available for the full period; other schemes are excluded. Each rated scheme is weighted by its current market value, and the three buckets total 100%.`,
      W - M * 2 + 20,
    ) as string[],
    M - 10,
    H - 82,
    { align: 'left' },
  )

  // ---------- fund vs benchmark ----------
  y = newPage('FUND VS BENCHMARK')
  ink(C.grey)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.text(
    doc.splitTextToSize('Fund return from NAV 1/3/5 years before the valuation date (3Y and 5Y are annualised). Difference is fund minus benchmark.', W - 80) as string[],
    40,
    y - 4,
  )
  y += 20
  const L = 40
  const nameW2 = 145
  const cw = (W - L * 2 - nameW2) / 9
  const sgn = (v: number | null) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`)
  const vHeader = () => {
    fill(C.gold)
    doc.rect(L, y - 14, W - L * 2, 28, 'F')
    ink(C.onGold)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.text('Scheme / benchmark', L + 5, y + 3)
    ;['fund', 'bench', 'diff'].forEach((k, gi) =>
      ['1Y', '3Y', '5Y'].forEach((h, i) =>
        doc.text(`${h} ${k}`, L + nameW2 + (gi * 3 + i + 1) * cw - 4, y + 3, { align: 'right' }),
      ),
    )
    y += 26
  }
  vHeader()
  const toneC = (v: number | null) => (v == null ? C.grey : v >= 0 ? [74, 222, 128] : [248, 113, 113])
  r.versus.forEach((row) => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    const nl = doc.splitTextToSize(row.name, nameW2 - 10) as string[]
    const bl = doc.splitTextToSize(row.benchmark ?? 'No benchmark', nameW2 - 10) as string[]
    const rh = (nl.length + bl.length) * 10 + 10
    if (y + rh > H - 60) {
      y = newPage('FUND VS BENCHMARK')
      vHeader()
    }
    ink(C.dark)
    nl.forEach((l, i) => doc.text(l, L + 5, y + i * 10))
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    ink(C.grey)
    bl.forEach((l, i) => doc.text(l, L + 5, y + (nl.length + i) * 10))
    const diffs = row.fund.map((f, i) => (f != null && row.bench[i] != null ? f - row.bench[i]! : null))
    ;[row.fund, row.bench, diffs].forEach((vals, gi) =>
      vals.forEach((v, i) => {
        doc.setFont('helvetica', gi === 2 ? 'bold' : 'normal')
        doc.setFontSize(8)
        ink(gi === 1 ? C.grey : toneC(v))
        doc.text(sgn(v), L + nameW2 + (gi * 3 + i + 1) * cw - 4, y, { align: 'right' })
      }),
    )
    stroke(C.line)
    doc.setLineWidth(0.5)
    doc.line(L, y + rh - 14, W - L, y + rh - 14)
    y += rh
  })

  // ---------- thank you ----------
  doc.addPage()
  fill(C.gold)
  doc.rect(0, 0, W, H, 'F')
  ink(C.onGold)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(58)
  doc.text('THANK YOU', W / 2, 420, { align: 'center' })
  wordmark(W / 2, 462, 24, true)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)

  const safe = r.investor.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'Investor'
  doc.save(`${safe}_Portfolio_Review.pdf`)
}
export type { JsPDF }
