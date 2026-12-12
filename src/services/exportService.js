import { nextTick, reactive } from 'vue'
import { Notify } from 'quasar'
import { fileName, formatDate, unitName } from '../utils/format'
import { formatMeasure } from '../utils/measure'
import { loadShop } from './settingsService'

// The five actions every measurement record offers. Everything is made in the browser.
export const EXPORTS = [
  { kind: 'pdf', label: 'Download PDF', short: 'PDF', icon: 'o_picture_as_pdf' },
  { kind: 'docx', label: 'Download Word', short: 'Word', icon: 'o_description' },
  { kind: 'png', label: 'Download PNG', short: 'PNG', icon: 'o_image' },
  { kind: 'jpg', label: 'Download JPG', short: 'JPG', icon: 'o_photo' },
  { kind: 'print', label: 'Print', short: 'Print', icon: 'o_print' },
]

// SheetExportHost renders this record off-screen as an A4 sheet. PDF, PNG and JPG are
// pictures of that sheet; printing shows only that sheet (see the print rules in app.css).
export const exportState = reactive({ record: null, customer: null, busy: null })

let host = null
export function setExportHost(element) {
  host = element
}

export function isBusy(record, kind) {
  return exportState.busy === `${record.id}:${kind}`
}

const A4_MM = { width: 210, height: 297 }
// WebKit can leave images and fonts out of the first render, so it gets a warm-up pass.
const needsWarmUp = /iP(hone|ad|od)/.test(navigator.userAgent) || /^((?!chrome|android).)*safari/i.test(navigator.userAgent)

async function renderSheet(record, customer) {
  await loadShop()
  exportState.record = record
  exportState.customer = customer
  await nextTick()
  await document.fonts.ready
  const sheet = host.querySelector('.sheet')
  await Promise.all([...sheet.querySelectorAll('img')].map((img) => img.decode().catch(() => {})))
  return sheet
}

async function sheetCanvas(sheet, pixelRatio) {
  const { toCanvas } = await import('html-to-image')
  const options = { pixelRatio, backgroundColor: '#ffffff' }
  if (needsWarmUp) await toCanvas(sheet, options)
  return toCanvas(sheet, options)
}

function canvasBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image.'))), type, quality)
  })
}

function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

// Word version of the sheet (A4), built with the docx library.
async function wordBlob(record, customer, shop) {
  const { AlignmentType, BorderStyle, Document, ImageRun, Packer, Paragraph, ShadingType, Table, TableCell, TableLayoutType, TableRow, TextRun, WidthType, convertMillimetersToTwip: mm } =
    await import('docx')
  const ACCENT = 'A8526C'
  const MUTED = '6F6468'

  // Font sizes are in half-points, spacing in twentieths of a point.
  const line = (text, { size = 22, bold = false, color, align, after = 40 } = {}) =>
    new Paragraph({
      alignment: align,
      spacing: { after },
      children: String(text)
        .split('\n')
        .map((part, index) => new TextRun({ text: part, size, bold, color, break: index ? 1 : 0 })),
    })
  const cell = (text, width, { bold = false, color, align, fill } = {}) =>
    new TableCell({
      width: { size: mm(width), type: WidthType.DXA },
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      shading: fill ? { type: ShadingType.CLEAR, color: 'auto', fill } : undefined,
      children: [new Paragraph({ alignment: align, children: [new TextRun({ text: String(text), bold, color })] })],
    })
  const table = (widths, rows, borders) =>
    new Table({
      layout: TableLayoutType.FIXED, // fixed column widths, or Word shrinks the table to its text
      width: { size: mm(widths[0] + widths[1]), type: WidthType.DXA },
      columnWidths: widths.map((width) => mm(width)),
      borders,
      rows,
    })

  const children = []
  if (shop.logo_url) {
    const image = new Image()
    image.src = shop.logo_url
    await image.decode()
    const height = 76 // about 20 mm
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
        children: [
          new ImageRun({
            type: shop.logo_url.startsWith('data:image/png') ? 'png' : 'jpg',
            data: shop.logo_url,
            transformation: { width: Math.round((image.naturalWidth / image.naturalHeight) * height), height },
          }),
        ],
      }),
    )
  }
  if (shop.shop_name) children.push(line(shop.shop_name, { size: 44, bold: true, color: ACCENT, align: AlignmentType.CENTER }))
  const contact = [shop.address, shop.phone].filter(Boolean).join(' · ')
  if (contact) children.push(line(contact, { size: 19, color: MUTED, align: AlignmentType.CENTER }))
  children.push(line('MEASUREMENT SHEET', { bold: true, color: MUTED, align: AlignmentType.CENTER, after: 240 }))

  const details = [
    ['Customer', customer.name],
    ['Mobile', customer.phone],
    ['Address', customer.address],
    ['Date', formatDate(record.measurement_date)],
    ['Garment', record.garment_name],
    ['Unit', unitName(record.unit)],
  ].filter(([, value]) => value)
  const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
  children.push(
    table(
      [35, 135],
      details.map(([label, value]) => new TableRow({ children: [cell(label, 35, { color: MUTED }), cell(value, 135, { bold: label === 'Customer' })] })),
      { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    ),
    line('', { after: 80 }),
    table(
      [120, 50],
      [
        new TableRow({
          tableHeader: true,
          children: [
            cell('Measurement', 120, { bold: true, fill: 'F7ECEF' }),
            cell(`Value (${record.unit})`, 50, { bold: true, align: AlignmentType.RIGHT, fill: 'F7ECEF' }),
          ],
        }),
        ...record.values.map(
          (item) => new TableRow({ children: [cell(item.label, 120), cell(formatMeasure(item), 50, { bold: true, align: AlignmentType.RIGHT })] }),
        ),
      ],
    ),
  )
  if (record.notes) children.push(line('', { after: 80 }), line('Special notes', { bold: true, color: MUTED }), line(record.notes))

  const doc = new Document({
    title: `Measurement sheet - ${customer.name}`,
    creator: shop.shop_name || 'TailorMate',
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4 in twentieths of a point
            margin: { top: mm(18), bottom: mm(18), left: mm(20), right: mm(20) },
          },
        },
        children,
      },
    ],
  })
  return Packer.toBlob(doc)
}

async function run(kind, record, customer) {
  const name = fileName(record, customer)

  if (kind === 'docx') return download(await wordBlob(record, customer, await loadShop()), `${name}.docx`)

  const sheet = await renderSheet(record, customer)
  if (kind === 'print') return window.print()

  if (kind === 'png') return download(await canvasBlob(await sheetCanvas(sheet, 2), 'image/png'), `${name}.png`)
  if (kind === 'jpg') return download(await canvasBlob(await sheetCanvas(sheet, 2), 'image/jpeg', 0.95), `${name}.jpg`)

  // PDF: the sheet as one A4 page, scaled to fit if the content ran longer than a page.
  const canvas = await sheetCanvas(sheet, 3)
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  const scale = Math.min(A4_MM.width / canvas.width, A4_MM.height / canvas.height)
  const width = canvas.width * scale
  pdf.setProperties({ title: `Measurement sheet - ${customer.name}` })
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', (A4_MM.width - width) / 2, 0, width, canvas.height * scale)
  pdf.save(`${name}.pdf`)
}

export async function exportRecord(kind, record, customer) {
  if (exportState.busy) return
  exportState.busy = `${record.id}:${kind}`
  // Building a file takes a moment; printing opens the browser's own dialog straight away.
  const done = kind === 'print' ? () => {} : Notify.create({ spinner: true, message: 'Preparing file…', timeout: 0, group: false })
  try {
    await run(kind, record, customer)
  } catch (error) {
    Notify.create({ type: 'negative', message: 'Could not create the file. Please try again.' })
  } finally {
    done()
    exportState.busy = null
  }
}
