import { nextTick, reactive } from 'vue'
import { Notify } from 'quasar'
import api, { errorMessage } from './api'
import { fileName } from './format'
import { loadShop } from './shop'

// The five actions every measurement record offers.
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

async function run(kind, record, customer) {
  const name = fileName(record, customer)

  if (kind === 'docx') {
    const { data } = await api.get(`/measurements/${record.id}/docx`, { responseType: 'blob' })
    return download(data, `${name}.docx`)
  }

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
    const reason = error?.isAxiosError ? errorMessage(error) : 'Could not create the file. Please try again.'
    Notify.create({ type: 'negative', message: reason })
  } finally {
    done()
    exportState.busy = null
  }
}
