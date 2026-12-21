import { useState } from 'react'
import { jsPDF } from 'jspdf'
import autoTable, { type CellHookData } from 'jspdf-autotable'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  FileText,
  FolderKanban,
  Printer,
  Share2,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import { PHOTO_BUCKET } from './lib/site-updates'

type ReportTask = {
  title: string
  status: string
  projectId: string
  projectName: string
  scheduledFor: string | null
}

type ReportProject = {
  id: string
  name: string
  progress: number
  location?: string | null
}

type ReportUpdate = {
  id: string
  text: string
  type: string
  createdAt: string
  projectId: string
  photoPaths?: string[]
}

type ReportCrew = {
  full_name: string
  role: string
  status: string
}

type ReportEquipment = {
  name: string
  equipment_type: string
  asset_tag?: string | null
  status: string
}

type ReportsProps = {
  tasks: ReportTask[]
  projects: ReportProject[]
  updates: ReportUpdate[]
  workspaceName: string
  preparedBy: string
  crewMembers?: ReportCrew[]
  equipment?: ReportEquipment[]
  onOpenDailyLog?: () => void
  onReportShared?: () => void
}

type RangeKey = 'all' | 'today' | 'week' | 'month' | 'custom'

type ReportData = {
  projectLabel: string
  periodLabel: string
  projects: ReportProject[]
  projectNameById: Record<string, string>
  completedProjects: number
  averageProgress: number
  tasks: ReportTask[]
  overdue: ReportTask[]
  updates: ReportUpdate[]
  planned: number
  inProgress: number
  completed: number
  updateCounts: Record<string, number>
}

const rangeOptions: Array<{ id: RangeKey; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Last 7 days' },
  { id: 'month', label: 'Last 30 days' },
  { id: 'all', label: 'All time' },
  { id: 'custom', label: 'Custom' },
]

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[character]
  })
}

function formatDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString()
}

function todayValue(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function parseDay(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function formatDay(value: string): string {
  if (!value) return ''
  return parseDay(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function resolveRange(range: RangeKey, from: string, to: string) {
  const now = new Date()
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)

  if (range === 'today') {
    return {
      start: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
      end: endOfToday,
      label: `Today, ${formatDay(todayValue())}`,
    }
  }

  if (range === 'week' || range === 'month') {
    const days = range === 'week' ? 6 : 29
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days)
    return {
      start,
      end: endOfToday,
      label: range === 'week' ? 'Last 7 days' : 'Last 30 days',
    }
  }

  if (range === 'custom') {
    const start = from ? parseDay(from) : null
    const end = to ? new Date(parseDay(to).getTime() + 24 * 60 * 60 * 1000 - 1) : null
    return {
      start,
      end,
      label: `${from ? formatDay(from) : 'Start'} to ${to ? formatDay(to) : 'today'}`,
    }
  }

  return { start: null, end: null, label: 'All time' }
}

function buildReportData(
  { tasks, projects, updates }: Pick<ReportsProps, 'tasks' | 'projects' | 'updates'>,
  projectId: string,
  range: RangeKey,
  from: string,
  to: string,
): ReportData {
  const { start, end, label } = resolveRange(range, from, to)
  const today = todayValue()

  const inRange = (date: Date) => {
    if (Number.isNaN(date.getTime())) return false
    if (start && date < start) return false
    if (end && date > end) return false
    return true
  }

  const scopedProjects =
    projectId === 'all' ? projects : projects.filter((project) => project.id === projectId)
  const projectTasks =
    projectId === 'all' ? tasks : tasks.filter((task) => task.projectId === projectId)
  const projectUpdates =
    projectId === 'all' ? updates : updates.filter((update) => update.projectId === projectId)

  const hasRange = Boolean(start || end)
  const rangeTasks = hasRange
    ? projectTasks.filter(
        (task) => task.scheduledFor && inRange(parseDay(task.scheduledFor)),
      )
    : projectTasks
  const rangeUpdates = hasRange
    ? projectUpdates.filter((update) => inRange(new Date(update.createdAt)))
    : projectUpdates

  const overdue = projectTasks.filter(
    (task) =>
      task.status !== 'Complete' && Boolean(task.scheduledFor && task.scheduledFor < today),
  )

  const updateCounts: Record<string, number> = {
    Progress: 0,
    'Delay or issue': 0,
    'Safety note': 0,
  }
  rangeUpdates.forEach((update) => {
    updateCounts[update.type] = (updateCounts[update.type] ?? 0) + 1
  })

  const projectNameById: Record<string, string> = {}
  projects.forEach((project) => {
    projectNameById[project.id] = project.name
  })

  const averageProgress =
    scopedProjects.length === 0
      ? 0
      : Math.round(
          scopedProjects.reduce((sum, project) => sum + project.progress, 0) /
            scopedProjects.length,
        )

  return {
    projectLabel:
      projectId === 'all' ? 'All projects' : (scopedProjects[0]?.name ?? 'Project'),
    periodLabel: label,
    projects: scopedProjects,
    projectNameById,
    completedProjects: scopedProjects.filter((project) => project.progress >= 100).length,
    averageProgress,
    tasks: rangeTasks,
    overdue,
    updates: rangeUpdates,
    planned: rangeTasks.filter((task) => task.status === 'Planned' || task.status === 'Next').length,
    inProgress: rangeTasks.filter((task) => task.status === 'In progress').length,
    completed: rangeTasks.filter((task) => task.status === 'Complete').length,
    updateCounts,
  }
}

function printReport(
  data: ReportData,
  workspaceName: string,
  preparedBy: string,
) {
  const generatedAt = new Date()
  const printWindow = window.open('', '_blank')

  if (!printWindow) {
    window.alert(
      'Your browser blocked the report window. Allow pop-ups for SITEPULSE, then try again.',
    )
    return
  }

  printWindow.opener = null

  const projectRows = data.projects.length
    ? data.projects
        .map(
          (project) => `
            <div class="project">
              <div class="project-top">
                <strong>${escapeHtml(project.name)}</strong>
                <span>${Math.round(project.progress)}%</span>
              </div>
              ${project.location ? `<div class="project-loc">${escapeHtml(project.location)}</div>` : ''}
              <div class="bar"><div class="bar-fill" style="width:${Math.max(0, Math.min(100, project.progress))}%"></div></div>
            </div>`,
        )
        .join('')
    : '<p class="empty">No projects recorded.</p>'

  const overdueRows = data.overdue.length
    ? data.overdue
        .map(
          (task) => `
            <tr>
              <td>${escapeHtml(task.title)}</td>
              <td>${escapeHtml(task.projectName)}</td>
              <td class="late">${task.scheduledFor ? escapeHtml(formatDay(task.scheduledFor)) : ''}</td>
            </tr>`,
        )
        .join('')
    : '<tr><td colspan="3" class="empty">No overdue tasks.</td></tr>'

  const taskRows = data.tasks.length
    ? data.tasks
        .map(
          (task) => `
            <tr>
              <td>${escapeHtml(task.title)}</td>
              <td>${escapeHtml(task.projectName)}</td>
              <td>${task.scheduledFor ? escapeHtml(formatDay(task.scheduledFor)) : 'Not scheduled'}</td>
              <td><span class="status">${escapeHtml(task.status)}</span></td>
            </tr>`,
        )
        .join('')
    : '<tr><td colspan="4" class="empty">No tasks recorded for this period.</td></tr>'

  const updateCards = data.updates.length
    ? data.updates
        .slice(0, 20)
        .map(
          (update) => `
            <article class="update">
              <p class="update-meta">${escapeHtml(update.type)} · ${escapeHtml(formatDate(update.createdAt))}</p>
              <p>${escapeHtml(update.text)}</p>
            </article>`,
        )
        .join('')
    : '<p class="empty">No site updates recorded for this period.</p>'

  const breakdown = `${data.updateCounts['Progress'] ?? 0} progress · ${data.updateCounts['Delay or issue'] ?? 0} delay or issue · ${data.updateCounts['Safety note'] ?? 0} safety note`

  const reportHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>SITEPULSE Report - ${escapeHtml(data.projectLabel)} - ${escapeHtml(generatedAt.toISOString().slice(0, 10))}</title>
  <style>
    :root { color-scheme: light; font-family: Arial, Helvetica, sans-serif; color: #172033; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #f1f5f9; padding: 32px 18px; }
    .page { max-width: 850px; margin: 0 auto; background: #fff; padding: 42px; border-radius: 18px; box-shadow: 0 12px 40px rgba(15, 23, 42, .10); }
    .brand { color: #52720b; font-size: 12px; font-weight: 800; letter-spacing: .18em; text-transform: uppercase; }
    h1 { margin: 10px 0 14px; font-size: 30px; letter-spacing: -.03em; }
    .meta { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 24px; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; font-size: 13px; }
    .meta span { color: #64748b; display: block; font-size: 10px; letter-spacing: .08em; text-transform: uppercase; margin-bottom: 2px; }
    .summary { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin: 24px 0; }
    .metric { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; }
    .metric-label { color: #64748b; font-size: 11px; }
    .metric-value { display: block; margin-top: 5px; font-size: 24px; font-weight: 700; }
    .metric.alert .metric-value { color: #b91c1c; }
    section { margin-top: 26px; }
    h2 { margin: 0 0 12px; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0; font-size: 17px; }
    .project { margin: 12px 0; break-inside: avoid; }
    .project-top { display: flex; justify-content: space-between; font-size: 14px; }
    .project-loc { color: #64748b; font-size: 12px; margin-top: 2px; }
    .bar { height: 8px; border-radius: 999px; background: #e2e8f0; margin-top: 6px; overflow: hidden; }
    .bar-fill { height: 100%; background: #62e600; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 10px 9px; border-bottom: 1px solid #e2e8f0; text-align: left; vertical-align: top; font-size: 13px; }
    th { color: #64748b; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; }
    .late { color: #b91c1c; font-weight: 700; }
    .status { display: inline-block; border-radius: 999px; background: #f1f5f9; padding: 4px 9px; font-size: 11px; font-weight: 700; }
    .breakdown { color: #475569; font-size: 13px; margin: 0 0 10px; }
    .update { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; margin: 10px 0; break-inside: avoid; }
    .update p { margin: 0; line-height: 1.55; font-size: 13px; white-space: pre-wrap; overflow-wrap: anywhere; }
    .update .update-meta { color: #52720b; font-size: 10px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; margin-bottom: 6px; }
    .empty { color: #64748b; }
    .footer { margin-top: 32px; border-top: 1px solid #e2e8f0; padding-top: 12px; color: #94a3b8; font-size: 10px; }
    @media (max-width: 600px) {
      body { padding: 0; background: #fff; }
      .page { padding: 24px 18px; border-radius: 0; box-shadow: none; }
      .summary { grid-template-columns: repeat(2, 1fr); }
      .meta { grid-template-columns: 1fr; }
    }
    @page { size: A4; margin: 16mm; }
    @media print {
      body { padding: 0; background: #fff; }
      .page { max-width: none; padding: 0; border-radius: 0; box-shadow: none; }
      .summary, .metric, .update, table, tr { break-inside: avoid; }
      h2 { break-after: avoid; }
    }
  </style>
</head>
<body>
  <main class="page">
    <header>
      <div class="brand">SITEPULSE · Project report</div>
      <h1>${escapeHtml(data.projectLabel)}</h1>
      <div class="meta">
        <div><span>Workspace</span>${escapeHtml(workspaceName)}</div>
        <div><span>Period</span>${escapeHtml(data.periodLabel)}</div>
        <div><span>Prepared by</span>${escapeHtml(preparedBy || 'Not specified')}</div>
        <div><span>Generated</span>${escapeHtml(formatDate(generatedAt))}</div>
      </div>
    </header>

    <div class="summary" aria-label="Report summary">
      <div class="metric"><span class="metric-label">Total tasks</span><strong class="metric-value">${data.tasks.length}</strong></div>
      <div class="metric"><span class="metric-label">Planned</span><strong class="metric-value">${data.planned}</strong></div>
      <div class="metric"><span class="metric-label">In progress</span><strong class="metric-value">${data.inProgress}</strong></div>
      <div class="metric"><span class="metric-label">Completed</span><strong class="metric-value">${data.completed}</strong></div>
      <div class="metric ${data.overdue.length > 0 ? 'alert' : ''}"><span class="metric-label">Overdue</span><strong class="metric-value">${data.overdue.length}</strong></div>
    </div>

    <section>
      <h2>Project progress</h2>
      ${projectRows}
    </section>

    <section>
      <h2>Overdue tasks</h2>
      <table>
        <thead><tr><th>Task</th><th>Project</th><th>Was due</th></tr></thead>
        <tbody>${overdueRows}</tbody>
      </table>
    </section>

    <section>
      <h2>Tasks</h2>
      <table>
        <thead><tr><th>Task</th><th>Project</th><th>Planned date</th><th>Status</th></tr></thead>
        <tbody>${taskRows}</tbody>
      </table>
    </section>

    <section>
      <h2>Site updates</h2>
      <p class="breakdown">${escapeHtml(breakdown)}</p>
      ${updateCards}
    </section>

    <footer class="footer">Generated by SITEPULSE</footer>
  </main>
  <script>
    window.addEventListener('load', function () {
      window.setTimeout(function () { window.print(); }, 300);
    });
  </script>
</body>
</html>`

  printWindow.document.open()
  printWindow.document.write(reportHtml)
  printWindow.document.close()
  printWindow.focus()
}

// ---------------------------------------------------------------------------
// Professional PDF report
// ---------------------------------------------------------------------------

const PDF_PHOTO_LIMIT = 24
const PDF_PHOTO_MAX_SIDE = 900

type PdfPhoto = { dataUrl: string; width: number; height: number }
type RGB = [number, number, number]

const NAVY: RGB = [16, 26, 42]
const LIME: RGB = [98, 230, 0]
const LIME_DARK: RGB = [82, 114, 11]
const RED: RGB = [185, 28, 28]
const AMBER: RGB = [180, 83, 9]
const GREEN: RGB = [4, 120, 87]
const SLATE: RGB = [71, 85, 105]
const MUTED: RGB = [100, 116, 139]
const LINE: RGB = [226, 232, 240]
const INK: RGB = [23, 32, 51]
const WHITE: RGB = [255, 255, 255]

const updateColor: Record<string, RGB> = {
  Progress: GREEN,
  'Delay or issue': AMBER,
  'Safety note': RED,
}

// Downloads one photo and shrinks it so the PDF stays small enough to send.
async function loadPhotoForPdf(path: string): Promise<PdfPhoto | null> {
  try {
    const { data, error } = await supabase.storage.from(PHOTO_BUCKET).download(path)
    if (error || !data) return null

    const bitmap = await createImageBitmap(data)
    const scale = Math.min(1, PDF_PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) {
      bitmap.close()
      return null
    }
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    return { dataUrl: canvas.toDataURL('image/jpeg', 0.7), width, height }
  } catch {
    return null
  }
}

async function loadReportPhotos(updates: ReportUpdate[]) {
  const wanted: string[] = []
  let total = 0
  for (const update of updates) {
    for (const path of update.photoPaths ?? []) {
      total += 1
      if (wanted.length < PDF_PHOTO_LIMIT) wanted.push(path)
    }
  }

  const loaded = new Map<string, PdfPhoto>()
  for (let index = 0; index < wanted.length; index += 4) {
    const batch = wanted.slice(index, index + 4)
    const results = await Promise.all(batch.map((path) => loadPhotoForPdf(path)))
    batch.forEach((path, position) => {
      const result = results[position]
      if (result) loaded.set(path, result)
    })
  }

  return { loaded, missing: total - loaded.size }
}

// The app icon is cached by the service worker, so this also works offline.
async function loadLogo(): Promise<string | null> {
  try {
    const response = await fetch('/icons/icon-192.png')
    if (!response.ok) return null
    const blob = await response.blob()
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

function prettyStatus(value: string): string {
  const text = value.replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function statusColor(value: string): RGB {
  switch (value) {
    case 'Complete':
    case 'Active':
    case 'Available':
      return GREEN
    case 'Overdue':
      return RED
    case 'In progress':
    case 'In use':
      return LIME_DARK
    case 'Maintenance':
      return AMBER
    case 'Inactive':
    case 'Retired':
      return MUTED
    default:
      return SLATE
  }
}

function taskStatusLabel(task: ReportTask, today: string): string {
  if (task.status === 'Complete') return 'Complete'
  if (task.scheduledFor && task.scheduledFor < today) return 'Overdue'
  return task.status === 'Next' ? 'Planned' : task.status
}

function buildReportPdf(args: {
  data: ReportData
  workspaceName: string
  preparedBy: string
  photos: Map<string, PdfPhoto>
  missingPhotos: number
  logo: string | null
  crew: ReportCrew[]
  equipment: ReportEquipment[]
}): Blob {
  const { data, workspaceName, preparedBy, photos, missingPhotos, logo, crew, equipment } = args
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 40
  const maxWidth = pageWidth - margin * 2
  const bottomLimit = pageHeight - 56
  const today = todayValue()
  let y = margin

  const textColor = (c: RGB) => doc.setTextColor(c[0], c[1], c[2])
  const fillColor = (c: RGB) => doc.setFillColor(c[0], c[1], c[2])
  const drawColor = (c: RGB) => doc.setDrawColor(c[0], c[1], c[2])

  function ensureSpace(height: number) {
    if (y + height > bottomLimit) {
      doc.addPage()
      y = margin
    }
  }

  function write(
    text: string,
    options: { size?: number; bold?: boolean; color?: RGB; gap?: number; width?: number } = {},
  ) {
    const size = options.size ?? 10
    doc.setFont('helvetica', options.bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    textColor(options.color ?? INK)
    const lines = doc.splitTextToSize(text, options.width ?? maxWidth) as string[]
    const lineHeight = size * 1.4
    lines.forEach((line) => {
      ensureSpace(lineHeight)
      doc.text(line, margin, y)
      y += lineHeight
    })
    y += options.gap ?? 4
  }

  function heading(title: string) {
    y += 14
    ensureSpace(40)
    fillColor(LIME)
    doc.rect(margin, y - 11, 4, 15, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12.5)
    textColor(NAVY)
    doc.text(title, margin + 12, y)
    y += 14
  }

  function drawBadge(label: string, color: RGB, x: number, baseline: number): number {
    const text = label.toUpperCase()
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    const width = doc.getTextWidth(text) + 12
    fillColor(color)
    doc.roundedRect(x, baseline - 9, width, 13, 3, 3, 'F')
    textColor(WHITE)
    doc.text(text, x + 6, baseline)
    return width
  }

  function runTable(
    head: string[],
    body: string[][],
    options: { headColor?: RGB; statusColumn?: number; columnWidths?: Record<number, number> } = {},
  ) {
    autoTable(doc, {
      startY: y,
      head: [head],
      body,
      margin: { left: margin, right: margin, bottom: 56 },
      theme: 'plain',
      styles: {
        fontSize: 9,
        cellPadding: { top: 6, bottom: 6, left: 6, right: 6 },
        textColor: INK,
        lineColor: LINE,
        lineWidth: { bottom: 0.6 },
        overflow: 'linebreak',
      },
      headStyles: {
        fillColor: options.headColor ?? NAVY,
        textColor: WHITE,
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: Object.fromEntries(
        Object.entries(options.columnWidths ?? {}).map(([column, width]) => [
          column,
          { cellWidth: width },
        ]),
      ),
      didParseCell: (hook: CellHookData) => {
        if (
          options.statusColumn !== undefined &&
          hook.section === 'body' &&
          hook.column.index === options.statusColumn
        ) {
          hook.cell.styles.fontStyle = 'bold'
          hook.cell.styles.textColor = statusColor(String(hook.cell.raw))
        }
      },
    })
    const last = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
    y = (last ? last.finalY : y) + 10
  }

  // ----- Header band -----
  fillColor(NAVY)
  doc.rect(0, 0, pageWidth, 108, 'F')
  fillColor(LIME)
  doc.rect(0, 108, pageWidth, 3, 'F')

  let brandX = margin
  if (logo) {
    try {
      doc.addImage(logo, 'PNG', margin, 24, 38, 38)
      brandX = margin + 48
    } catch {
      brandX = margin
    }
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  textColor(WHITE)
  doc.text('SITE', brandX, 41)
  const siteWidth = doc.getTextWidth('SITE')
  textColor(LIME)
  doc.text('PULSE', brandX + siteWidth, 41)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  textColor([148, 163, 184])
  doc.text('SITE PROGRESS REPORT', brandX, 55)

  doc.setFontSize(8.5)
  doc.text(`Generated ${formatDate(new Date())}`, pageWidth - margin, 41, { align: 'right' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(21)
  textColor(WHITE)
  const titleLines = doc.splitTextToSize(data.projectLabel, maxWidth) as string[]
  doc.text(titleLines[0] ?? '', margin, 93)

  y = 132

  // ----- Meta row -----
  const metaItems: Array<[string, string]> = [
    ['Workspace', workspaceName],
    ['Prepared by', preparedBy || 'Not specified'],
    ['Period', data.periodLabel],
  ]
  const metaWidth = maxWidth / 3
  metaItems.forEach(([label, value], index) => {
    const x = margin + index * metaWidth
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    textColor(MUTED)
    doc.text(label.toUpperCase(), x, y)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    textColor(INK)
    const valueLines = doc.splitTextToSize(value, metaWidth - 10) as string[]
    doc.text(valueLines[0] ?? '', x, y + 13)
  })
  y += 34

  // ----- Status banner -----
  const safety = data.updateCounts['Safety note'] ?? 0
  const delays = data.updateCounts['Delay or issue'] ?? 0
  const flags: string[] = []
  if (data.overdue.length > 0) {
    flags.push(`${data.overdue.length} overdue task${data.overdue.length === 1 ? '' : 's'}`)
  }
  if (safety > 0) flags.push(`${safety} safety note${safety === 1 ? '' : 's'}`)
  if (delays > 0) flags.push(`${delays} delay or issue${delays === 1 ? '' : 's'}`)

  const isCritical = safety > 0 || data.overdue.length > 0
  const bannerTone: RGB = flags.length === 0 ? GREEN : isCritical ? RED : AMBER
  const bannerFill: RGB =
    flags.length === 0 ? [236, 253, 245] : isCritical ? [254, 242, 242] : [255, 251, 235]
  fillColor(bannerFill)
  drawColor(bannerTone)
  doc.setLineWidth(0.8)
  doc.roundedRect(margin, y, maxWidth, 30, 5, 5, 'FD')
  fillColor(bannerTone)
  doc.roundedRect(margin, y, 5, 30, 2, 2, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  textColor(bannerTone)
  doc.text(
    flags.length === 0
      ? 'On track: no overdue tasks, delays or safety notes in this period.'
      : `Attention needed: ${flags.join(', ')}.`,
    margin + 16,
    y + 19,
  )
  y += 46

  // ----- KPI cards -----
  const kpis: Array<{ label: string; value: string; tone: RGB }> = [
    { label: 'Overall progress', value: `${data.averageProgress}%`, tone: NAVY },
    { label: 'Tasks completed', value: `${data.completed}/${data.tasks.length}`, tone: GREEN },
    { label: 'Overdue tasks', value: String(data.overdue.length), tone: data.overdue.length > 0 ? RED : MUTED },
    { label: 'Site updates', value: String(data.updates.length), tone: NAVY },
    { label: 'Delays or issues', value: String(delays), tone: delays > 0 ? AMBER : MUTED },
    { label: 'Safety notes', value: String(safety), tone: safety > 0 ? RED : MUTED },
  ]
  const cardGap = 10
  const cardWidth = (maxWidth - cardGap * 2) / 3
  const cardHeight = 58
  ensureSpace(cardHeight * 2 + cardGap)
  kpis.forEach((kpi, index) => {
    const column = index % 3
    const row = Math.floor(index / 3)
    const x = margin + column * (cardWidth + cardGap)
    const top = y + row * (cardHeight + cardGap)
    fillColor([248, 250, 252])
    drawColor(LINE)
    doc.setLineWidth(0.6)
    doc.roundedRect(x, top, cardWidth, cardHeight, 6, 6, 'FD')
    fillColor(kpi.tone)
    doc.roundedRect(x + 8, top + 10, 3, cardHeight - 20, 1.5, 1.5, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    textColor(MUTED)
    doc.text(kpi.label.toUpperCase(), x + 18, top + 20)
    doc.setFontSize(21)
    textColor(kpi.tone)
    doc.text(kpi.value, x + 18, top + 45)
  })
  y += cardHeight * 2 + cardGap + 4

  // ----- Project progress -----
  heading('Project progress')
  if (data.projects.length === 0) {
    write('No projects recorded.', { color: MUTED })
  } else {
    data.projects.forEach((project) => {
      ensureSpace(38)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      textColor(INK)
      doc.text(project.name, margin, y)
      doc.text(`${Math.round(project.progress)}%`, pageWidth - margin, y, { align: 'right' })
      if (project.location) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8)
        textColor(MUTED)
        doc.text(project.location, margin, y + 11)
      }
      const barTop = y + (project.location ? 17 : 8)
      fillColor(LINE)
      doc.roundedRect(margin, barTop, maxWidth, 7, 3.5, 3.5, 'F')
      const fillWidth = (maxWidth * Math.max(0, Math.min(100, project.progress))) / 100
      if (fillWidth > 1) {
        fillColor(LIME)
        doc.roundedRect(margin, barTop, fillWidth, 7, 3.5, 3.5, 'F')
      }
      y = barTop + 22
    })
  }

  // ----- Key highlights -----
  const highlights = data.updates.filter(
    (update) => update.type === 'Safety note' || update.type === 'Delay or issue',
  )
  if (highlights.length > 0) {
    heading('Key highlights')
    highlights.slice(0, 6).forEach((update) => {
      ensureSpace(44)
      const color = updateColor[update.type] ?? SLATE
      const badgeWidth = drawBadge(update.type, color, margin, y)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      textColor(MUTED)
      doc.text(
        `${formatDate(update.createdAt)} - ${data.projectNameById[update.projectId] ?? 'Project'}`,
        margin + badgeWidth + 8,
        y,
      )
      y += 14
      const trimmed = update.text.length > 200 ? `${update.text.slice(0, 197)}...` : update.text
      write(trimmed, { size: 10, gap: 8 })
    })
    if (highlights.length > 6) {
      write(`${highlights.length - 6} more in the site updates below.`, {
        size: 9,
        color: MUTED,
      })
    }
  }

  // ----- Overdue tasks -----
  if (data.overdue.length > 0) {
    heading(`Overdue tasks (${data.overdue.length})`)
    runTable(
      ['Task', 'Project', 'Was due'],
      data.overdue.map((task) => [
        task.title,
        task.projectName,
        task.scheduledFor ? formatDay(task.scheduledFor) : '',
      ]),
      { headColor: RED, columnWidths: { 1: 140, 2: 90 } },
    )
  }

  // ----- Tasks -----
  heading(`Tasks (${data.tasks.length})`)
  if (data.tasks.length === 0) {
    write('No tasks recorded for this period.', { color: MUTED })
  } else {
    runTable(
      ['Task', 'Project', 'Planned', 'Status'],
      data.tasks.map((task) => [
        task.title,
        task.projectName,
        task.scheduledFor ? formatDay(task.scheduledFor) : 'Not scheduled',
        taskStatusLabel(task, today),
      ]),
      { statusColumn: 3, columnWidths: { 1: 120, 2: 80, 3: 70 } },
    )
  }

  // ----- Crew and equipment -----
  if (crew.length > 0 || equipment.length > 0) {
    heading('Crew and equipment')
    write('Workspace roster at the time this report was generated.', {
      size: 8.5,
      color: MUTED,
      gap: 8,
    })
    if (crew.length > 0) {
      write(`Crew (${crew.filter((member) => member.status === 'active').length} active of ${crew.length})`, {
        size: 10,
        bold: true,
        gap: 4,
      })
      runTable(
        ['Name', 'Role', 'Status'],
        crew
          .slice(0, 20)
          .map((member) => [member.full_name, member.role, prettyStatus(member.status)]),
        { statusColumn: 2, columnWidths: { 2: 80 } },
      )
      if (crew.length > 20) write(`${crew.length - 20} more not shown.`, { size: 8.5, color: MUTED })
    }
    if (equipment.length > 0) {
      write(`Equipment (${equipment.length})`, { size: 10, bold: true, gap: 4 })
      runTable(
        ['Equipment', 'Type', 'Asset tag', 'Status'],
        equipment
          .slice(0, 20)
          .map((item) => [
            item.name,
            item.equipment_type,
            item.asset_tag ?? '-',
            prettyStatus(item.status),
          ]),
        { statusColumn: 3, columnWidths: { 2: 70, 3: 80 } },
      )
      if (equipment.length > 20) {
        write(`${equipment.length - 20} more not shown.`, { size: 8.5, color: MUTED })
      }
    }
  }

  // ----- Site updates, grouped by day -----
  heading(`Site updates (${data.updates.length})`)
  write(
    `${data.updateCounts['Progress'] ?? 0} progress   |   ${delays} delay or issue   |   ${safety} safety note`,
    { size: 9, color: SLATE, gap: 6 },
  )
  if (missingPhotos > 0) {
    write(
      `Note: ${missingPhotos} photo${missingPhotos === 1 ? '' : 's'} could not be included (no connection, or more than ${PDF_PHOTO_LIMIT} photos in this report).`,
      { size: 8.5, color: AMBER, gap: 6 },
    )
  }

  if (data.updates.length === 0) {
    write('No site updates recorded for this period.', { color: MUTED })
  } else {
    const sorted = [...data.updates].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    const groups = new Map<string, ReportUpdate[]>()
    sorted.forEach((update) => {
      const date = new Date(update.createdAt)
      const key = Number.isNaN(date.getTime())
        ? 'unknown'
        : `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
      groups.set(key, [...(groups.get(key) ?? []), update])
    })

    groups.forEach((items) => {
      const firstDate = new Date(items[0].createdAt)
      const dayText = Number.isNaN(firstDate.getTime())
        ? 'Date unavailable'
        : firstDate.toLocaleDateString(undefined, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })
      ensureSpace(60)
      y += 6
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      textColor(NAVY)
      doc.text(dayText, margin, y)
      drawColor(LINE)
      doc.setLineWidth(0.6)
      doc.line(margin, y + 5, pageWidth - margin, y + 5)
      y += 20

      items.forEach((update) => {
        ensureSpace(52)
        const color = updateColor[update.type] ?? SLATE
        const badgeWidth = drawBadge(update.type, color, margin, y)
        const time = new Date(update.createdAt)
        const timeText = Number.isNaN(time.getTime())
          ? ''
          : time.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8)
        textColor(MUTED)
        doc.text(
          `${timeText}   ${data.projectNameById[update.projectId] ?? 'Project'}`,
          margin + badgeWidth + 8,
          y,
        )
        y += 15
        write(update.text, { size: 10, gap: 4 })

        const shots = (update.photoPaths ?? [])
          .map((path) => photos.get(path))
          .filter((shot): shot is PdfPhoto => Boolean(shot))

        if (shots.length > 0) {
          const gap = 8
          const cellWidth = (maxWidth - gap) / 2
          for (let index = 0; index < shots.length; index += 2) {
            const sized = shots.slice(index, index + 2).map((shot) => {
              const scale = Math.min(cellWidth / shot.width, 170 / shot.height)
              return { shot, w: shot.width * scale, h: shot.height * scale }
            })
            const rowHeight = Math.max(...sized.map((item) => item.h))
            ensureSpace(rowHeight + gap)
            sized.forEach((item, column) => {
              doc.addImage(
                item.shot.dataUrl,
                'JPEG',
                margin + column * (cellWidth + gap),
                y,
                item.w,
                item.h,
              )
            })
            y += rowHeight + gap
          }
        }
        y += 8
      })
    })
  }

  // ----- Sign-off -----
  ensureSpace(120)
  heading('Sign-off')
  y += 12
  const signWidth = (maxWidth - 30) / 3
  const signLabels = ['Prepared by', 'Reviewed by', 'Date']
  signLabels.forEach((label, index) => {
    const x = margin + index * (signWidth + 15)
    if (index === 0) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      textColor(INK)
      const nameLines = doc.splitTextToSize(preparedBy || '', signWidth) as string[]
      doc.text(nameLines[0] ?? '', x, y + 22)
    }
    drawColor(SLATE)
    doc.setLineWidth(0.7)
    doc.line(x, y + 30, x + signWidth, y + 30)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    textColor(MUTED)
    doc.text(label, x, y + 42)
  })
  y += 56
  signLabels.slice(0, 2).forEach((_, index) => {
    const x = margin + index * (signWidth + 15)
    drawColor(SLATE)
    doc.line(x, y + 30, x + signWidth, y + 30)
    doc.setFontSize(8)
    textColor(MUTED)
    doc.text('Signature', x, y + 42)
  })

  // ----- Footer on every page -----
  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    drawColor(LINE)
    doc.setLineWidth(0.6)
    doc.line(margin, pageHeight - 40, pageWidth - margin, pageHeight - 40)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    textColor(MUTED)
    const footerLeft = doc.splitTextToSize(
      `SITEPULSE  |  ${workspaceName}  |  ${data.projectLabel}`,
      maxWidth - 80,
    ) as string[]
    doc.text(footerLeft[0] ?? '', margin, pageHeight - 26)
    doc.text(`Page ${page} of ${pageCount}`, pageWidth - margin, pageHeight - 26, {
      align: 'right',
    })
  }

  return doc.output('blob')
}

async function createReportFile(
  data: ReportData,
  workspaceName: string,
  preparedBy: string,
  crew: ReportCrew[],
  equipment: ReportEquipment[],
): Promise<{ file: File; missing: number }> {
  const [{ loaded, missing }, logo] = await Promise.all([
    loadReportPhotos(data.updates),
    loadLogo(),
  ])
  const blob = buildReportPdf({
    data,
    workspaceName,
    preparedBy,
    photos: loaded,
    missingPhotos: missing,
    logo,
    crew,
    equipment,
  })
  const file = new File([blob], `SITEPULSE-report-${todayValue()}.pdf`, {
    type: 'application/pdf',
  })
  return { file, missing }
}

function downloadFile(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10000)
}

type DeliveryOutcome = 'shared' | 'downloaded' | 'cancelled' | 'needs-tap'

async function deliverReportFile(
  file: File,
  title: string,
  fallbackToDownload: boolean,
): Promise<DeliveryOutcome> {
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      if (!fallbackToDownload) return 'needs-tap'
    }
  }

  downloadFile(file)
  return 'downloaded'
}

function Reports({
  tasks,
  projects,
  updates,
  workspaceName,
  preparedBy,
  crewMembers = [],
  equipment = [],
  onOpenDailyLog,
  onReportShared,
}: ReportsProps) {
  const [projectId, setProjectId] = useState('all')
  const [range, setRange] = useState<RangeKey>('today')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [isPreparing, setIsPreparing] = useState(false)
  const [readyFile, setReadyFile] = useState<{ file: File; signature: string } | null>(null)
  const [shareMessage, setShareMessage] = useState('')
  const reportSignature = `${projectId}|${range}|${fromDate}|${toDate}`

  const data = buildReportData(
    { tasks, projects, updates },
    projectId,
    range,
    fromDate,
    toDate,
  )

  const completionPercent =
    data.tasks.length === 0 ? 0 : Math.round((data.completed / data.tasks.length) * 100)

  const cardBase = 'min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5'

  async function handleShare() {
    setShareMessage('')
    setReadyFile(null)
    setIsPreparing(true)
    try {
      const { file, missing } = await createReportFile(
        data,
        workspaceName,
        preparedBy,
        crewMembers,
        equipment,
      )
      const outcome = await deliverReportFile(
        file,
        `SITEPULSE report · ${data.projectLabel}`,
        false,
      )
      if (outcome === 'needs-tap') setReadyFile({ file, signature: reportSignature })
      if (outcome === 'shared' || outcome === 'downloaded') onReportShared?.()
      if (missing > 0) {
        setShareMessage(
          `${missing} photo${missing === 1 ? ' was' : 's were'} left out of the PDF (no connection, or over the ${PDF_PHOTO_LIMIT}-photo limit).`,
        )
      }
    } catch {
      setShareMessage('Could not prepare the report. Please try again.')
    } finally {
      setIsPreparing(false)
    }
  }

  async function sendReadyFile() {
    if (!readyFile) return
    const outcome = await deliverReportFile(
      readyFile.file,
      `SITEPULSE report · ${data.projectLabel}`,
      true,
    )
     if (outcome === 'shared' || outcome === 'downloaded') {
      setReadyFile(null)
      onReportShared?.()
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-5 sm:px-5 sm:py-7 lg:px-8 lg:py-10">
      <section className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
            Project overview
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">Reports</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">
            {data.projectLabel} · {data.periodLabel}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <button
            type="button"
            onClick={() => void handleShare()}
            disabled={isPreparing}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-lime-300 disabled:opacity-60 sm:w-auto"
          >
            <Share2 size={18} />
            {isPreparing ? 'Preparing PDF…' : 'Share as PDF'}
          </button>
          <button
            type="button"
            onClick={() => printReport(data, workspaceName, preparedBy)}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#101a2a] px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 sm:w-auto"
          >
            <Printer size={18} />
            Print / Save as PDF
          </button>
        </div>
      </section>

      {readyFile && readyFile.signature === reportSignature && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-lime-200 bg-lime-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-lime-900">Your PDF is ready to send.</p>
          <button
            type="button"
            onClick={() => void sendReadyFile()}
            className="min-h-11 rounded-xl bg-lime-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-lime-300"
          >
            Send PDF
          </button>
        </div>
      )}
      {shareMessage && (
        <p role="status" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {shareMessage}
        </p>
      )}

      <section className="mb-5 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <label className="block text-sm font-semibold text-slate-700 lg:w-72">
            Project
            <select
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100 sm:min-h-0"
            >
              <option value="all">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>

          <div
            role="group"
            aria-label="Report period"
            className="flex flex-1 flex-wrap gap-2"
          >
            {rangeOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={range === option.id}
                onClick={() => setRange(option.id)}
                className={`min-h-11 rounded-full px-4 py-2 text-sm font-semibold transition sm:min-h-0 ${
                  range === option.id
                    ? 'bg-[#314b3d] text-white shadow-sm'
                    : 'border border-[#e1e8dd] bg-[#f7f8f3] text-[#63705f] hover:bg-[#edf1e9]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {range === 'custom' && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:max-w-lg">
            <label className="block text-sm font-semibold text-slate-700">
              From
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(event) => setFromDate(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal sm:min-h-0"
              />
            </label>
            <label className="block text-sm font-semibold text-slate-700">
              To
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(event) => setToDate(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal sm:min-h-0"
              />
            </label>
          </div>
        )}
        {range !== 'all' && (
          <p className="mt-3 text-xs leading-5 text-slate-500">
            Tasks are matched by their planned date, and site updates by the day they were
            logged. Overdue tasks always show what is late as of today.
          </p>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <div className={cardBase}>
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 sm:mb-4">
            <FolderKanban size={20} />
          </div>
          <p className="text-xs leading-5 text-slate-500 sm:text-sm">Projects</p>
          <p className="mt-1 text-2xl font-bold sm:text-3xl">{data.projects.length}</p>
          <p className="mt-1 text-xs font-semibold text-emerald-700">
            {data.completedProjects} complete
          </p>
        </div>

        <div className={cardBase}>
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-800 sm:mb-4">
            <ClipboardList size={20} />
          </div>
          <p className="text-xs leading-5 text-slate-500 sm:text-sm">Tasks planned</p>
          <p className="mt-1 text-2xl font-bold sm:text-3xl">{data.planned}</p>
        </div>

        <div className={cardBase}>
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-lime-100 text-lime-800 sm:mb-4">
            <Clock3 size={20} />
          </div>
          <p className="text-xs leading-5 text-slate-500 sm:text-sm">Tasks in progress</p>
          <p className="mt-1 text-2xl font-bold sm:text-3xl">{data.inProgress}</p>
        </div>

        <div className={cardBase}>
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 sm:mb-4">
            <CheckCircle2 size={20} />
          </div>
          <p className="text-xs leading-5 text-slate-500 sm:text-sm">Tasks completed</p>
          <p className="mt-1 text-2xl font-bold sm:text-3xl">{data.completed}</p>
        </div>

        <div
          className={`${cardBase} col-span-2 lg:col-span-1 ${
            data.overdue.length > 0 ? 'border-red-200 bg-red-50/60' : ''
          }`}
        >
          <div
            className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl sm:mb-4 ${
              data.overdue.length > 0 ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <AlertTriangle size={20} />
          </div>
          <p className="text-xs leading-5 text-slate-500 sm:text-sm">Tasks overdue</p>
          <p
            className={`mt-1 text-2xl font-bold sm:text-3xl ${
              data.overdue.length > 0 ? 'text-red-700' : ''
            }`}
          >
            {data.overdue.length}
          </p>
        </div>
      </section>

      {data.overdue.length > 0 && (
        <section className="mt-4 rounded-3xl border border-red-200 bg-white p-4 shadow-sm sm:p-6 lg:mt-5">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
              <AlertTriangle size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold">Overdue tasks</h2>
              <p className="text-sm leading-5 text-slate-500">Planned dates that have already passed</p>
            </div>
          </div>
          <div className="space-y-2">
            {data.overdue.slice(0, 6).map((task, index) => (
              <div
                key={`${task.title}-${index}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{task.title}</p>
                  <p className="truncate text-xs text-slate-500">{task.projectName}</p>
                </div>
                <span className="text-xs font-semibold text-red-700">
                  Due {task.scheduledFor ? formatDay(task.scheduledFor) : ''}
                </span>
              </div>
            ))}
            {data.overdue.length > 6 && (
              <p className="text-xs text-slate-500">
                and {data.overdue.length - 6} more in the printed report.
              </p>
            )}
          </div>
        </section>
      )}

      <section className="mt-4 grid gap-4 lg:mt-5 lg:grid-cols-[1fr_1.2fr] lg:gap-5">
        <div className="space-y-4 lg:space-y-5">
          <div className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lime-100 text-lime-800">
                <CheckCircle2 size={20} />
              </div>
              <div className="min-w-0">
                <h2 className="font-bold">Task completion</h2>
                <p className="text-sm leading-5 text-slate-500">
                  {data.completed} of {data.tasks.length} tasks complete
                </p>
              </div>
            </div>

            <div className="mt-6 h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-lime-400 transition-all"
                style={{ width: `${completionPercent}%` }}
              />
            </div>

            <p className="mt-3 text-sm font-semibold text-slate-700">
              {data.tasks.length === 0
                ? 'No tasks in this view'
                : `${completionPercent}% complete`}
            </p>
          </div>

          <div className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <FolderKanban size={20} />
              </div>
              <div className="min-w-0">
                <h2 className="font-bold">Project progress</h2>
                <p className="text-sm leading-5 text-slate-500">Overall percent complete</p>
              </div>
            </div>
            {data.projects.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No projects yet.</p>
            ) : (
              <div className="space-y-4">
                {data.projects.map((project) => (
                  <div key={project.id}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate font-semibold text-slate-800">
                        {project.name}
                      </span>
                      <span className="font-bold text-slate-900">{Math.round(project.progress)}%</span>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-lime-400"
                        style={{ width: `${Math.max(0, Math.min(100, project.progress))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <FileText size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold">Site updates</h2>
              <p className="break-words text-sm leading-5 text-slate-500">
                {data.updates.length} update{data.updates.length === 1 ? '' : 's'} in this view
              </p>
            </div>
          </div>

          <div className="mb-4 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-lime-100 px-3 py-1.5 text-lime-800">
              {data.updateCounts['Progress'] ?? 0} progress
            </span>
            <span className="rounded-full bg-amber-100 px-3 py-1.5 text-amber-800">
              {data.updateCounts['Delay or issue'] ?? 0} delay or issue
            </span>
            <span className="rounded-full bg-sky-100 px-3 py-1.5 text-sky-800">
              {data.updateCounts['Safety note'] ?? 0} safety note
            </span>
          </div>

          {data.updates.length > 0 ? (
            <div className="space-y-3">
              {data.updates.slice(0, 5).map((update) => (
                <article key={update.id} className="rounded-xl bg-slate-50 p-3.5 sm:p-4">
                  <p className="break-words text-xs font-semibold leading-5 uppercase tracking-wide text-lime-800">
                    {update.type} · {new Date(update.createdAt).toLocaleString()}
                  </p>
                  <p className="mt-2 break-words text-sm leading-6 text-slate-700">
                    {update.text}
                  </p>
                </article>
              ))}
              {onOpenDailyLog && (
                <button
                  type="button"
                  onClick={onOpenDailyLog}
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-slate-800 hover:text-lime-800 sm:min-h-0"
                >
                  View all in daily log <ChevronRight size={16} />
                </button>
              )}
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
              No site updates for this view. Try another period or add an update from the dashboard.
            </p>
          )}
        </div>
      </section>
    </main>
  )
}

export default Reports