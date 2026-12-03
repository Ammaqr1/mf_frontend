import html2canvas from 'html2canvas-pro'

// Sections to export are elements marked with data-export in the page.
async function captureSections(root: HTMLElement): Promise<HTMLCanvasElement[]> {
  const bg = getComputedStyle(document.body).backgroundColor || '#ffffff'
  const nodes = [...root.querySelectorAll<HTMLElement>('[data-export]')]
  const out: HTMLCanvasElement[] = []
  for (const el of nodes) {
    out.push(await html2canvas(el, { scale: 2, backgroundColor: bg, logging: false }))
  }
  return out
}

// Cut a tall canvas into pieces no taller than `maxH` (px), so long tables span pages.
function slice(canvas: HTMLCanvasElement, maxH: number): HTMLCanvasElement[] {
  if (canvas.height <= maxH) return [canvas]
  const parts: HTMLCanvasElement[] = []
  for (let y = 0; y < canvas.height; y += maxH) {
    const h = Math.min(maxH, canvas.height - y)
    const c = document.createElement('canvas')
    c.width = canvas.width
    c.height = h
    c.getContext('2d')!.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h)
    parts.push(c)
  }
  return parts
}

const safeName = (s: string) => s.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'report'

export async function exportPdf(root: HTMLElement, title: string) {
  const { jsPDF } = await import('jspdf')
  const sections = await captureSections(root)
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 28
  const contentW = pageW - margin * 2
  const contentH = pageH - margin * 2

  doc.setFontSize(16)
  doc.text(title, margin, margin + 8)
  let y = margin + 28

  for (const sec of sections) {
    const scale = contentW / sec.width
    // a piece must fit on one page: max canvas height for that
    for (const part of slice(sec, Math.floor(contentH / scale))) {
      const h = part.height * scale
      if (y + h > pageH - margin) {
        doc.addPage()
        y = margin
      }
      doc.addImage(part.toDataURL('image/png'), 'PNG', margin, y, contentW, h)
      y += h + 12
    }
  }
  doc.save(`${safeName(title)}.pdf`)
}

export async function exportPpt(root: HTMLElement, title: string) {
  const { default: PptxGenJS } = await import('pptxgenjs')
  const sections = await captureSections(root)
  const pptx = new PptxGenJS()
  pptx.layout = 'LAYOUT_WIDE' // 13.33 x 7.5 in
  const W = 13.33
  const H = 7.5
  const m = 0.4

  const cover = pptx.addSlide()
  cover.addText(title, { x: m, y: 3, w: W - m * 2, h: 1, fontSize: 32, bold: true })
  cover.addText(new Date().toLocaleDateString('en-IN', { dateStyle: 'long' }), {
    x: m,
    y: 4,
    w: W - m * 2,
    h: 0.5,
    fontSize: 16,
    color: '666666',
  })

  const boxW = W - m * 2
  const boxH = H - m * 2
  for (const sec of sections) {
    // fit by width; split if taller than the slide
    const maxPx = Math.floor((sec.width * boxH) / boxW)
    for (const part of slice(sec, maxPx)) {
      const h = Math.min(boxH, (part.height * boxW) / part.width)
      pptx.addSlide().addImage({
        data: part.toDataURL('image/png'),
        x: m,
        y: m,
        w: boxW,
        h,
      })
    }
  }
  await pptx.writeFile({ fileName: `${safeName(title)}.pptx` })
}
