import { useState } from 'react'
import { jsPDF } from 'jspdf'
import autoTable, { type CellHookData } from 'jspdf-autotable'
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  FileText,
  FolderKanban,
  HardHat,
  Image as ImageIcon,
  Share2,
  TrendingUp,
  Users,
  Funnel,
} from 'lucide-react'
import site from './assets/workspace-site.webp'
import { supabase } from './lib/supabase'
import { PHOTO_BUCKET } from './lib/site-updates'
import AiSummary from './AiSummary'
import { loadAttendanceRange } from './lib/attendance'
import { loadMaterials, stockOf } from './lib/materials'
type ReportTask = {
  title: string
  status: string
  projectId: string
  projectName: string
  scheduledFor: string | null
  assigneeName?: string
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
  id: string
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
  organizationId: string
  tasks: ReportTask[]
  projects: ReportProject[]
  updates: ReportUpdate[]
  workspaceName: string
  preparedBy: string
  crewMembers?: ReportCrew[]
  equipment?: ReportEquipment[]
  onOpenDailyLog?: () => void
  onReportShared?: () => void
  onSwitchWorkspace?: () => void
}

type RangeKey = 'all' | 'today' | 'week' | 'month' | 'custom'

type ReportData = {
  materials?: Array<{ project: string; material: string; unit: string; received: number; used: number; left: number }> | null
  fromDay: string
  toDay: string
  attendance?: Array<{ name: string; role: string; present: number; absent: number }> | null
    aiSummary?: string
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

  const dayKey = (date: Date | null) =>
    date
      ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      : ''

  return {
    fromDay: dayKey(start),
    toDay: dayKey(end),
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

// ---------------------------------------------------------------------------
// Professional PDF report
// ---------------------------------------------------------------------------

const PDF_PHOTO_LIMIT = 24
const PDF_PHOTO_MAX_SIDE = 900

type PdfPhoto = { dataUrl: string; width: number; height: number }
type RGB = [number, number, number]

const NAVY: RGB = [16, 26, 42]
const LIME: RGB = [149, 245, 10]
const LIME_DARK: RGB = [82, 114, 11]
const RED: RGB = [185, 28, 28]
const AMBER: RGB = [180, 83, 9]
const GREEN: RGB = [4, 120, 87]
const SLATE: RGB = [71, 85, 105]
const MUTED: RGB = [100, 116, 139]
const LINE: RGB = [226, 232, 240]
const SOFT: RGB = [247, 248, 246]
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
    y += 16
    ensureSpace(60)
    fillColor(LIME)
    doc.rect(margin, y - 9, 3, 12, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    textColor(NAVY)
    doc.text(title.toUpperCase(), margin + 10, y)
    y += 20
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
      head: [head.map((title) => title.toUpperCase())],
      body,
      margin: { left: margin, right: margin, bottom: 56 },
      theme: 'plain',
      styles: {
        fontSize: 9,
        cellPadding: { top: 7, bottom: 6, left: 6, right: 6 },
        textColor: INK,
        lineColor: LINE,
        lineWidth: { bottom: 0.6 },
        overflow: 'linebreak',
      },
      headStyles: {
        textColor: options.headColor ?? MUTED,
        lineColor: NAVY,
        lineWidth: { bottom: 0.9 },
        fontStyle: 'bold',
        fontSize: 7.5,
      },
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
    y = (last ? last.finalY : y) + 18
  }

  // ----- Header band -----
  const safety = data.updateCounts['Safety note'] ?? 0
  const delays = data.updateCounts['Delay or issue'] ?? 0

  function put(value: string, x: number, top: number, size: number, color: RGB, bold = false, align: 'left' | 'right' | 'center' = 'left') {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    textColor(color)
    doc.text(value, x, top, { align })
  }

  let brandX = margin
  if (logo) {
    try {
      doc.addImage(logo, 'PNG', margin, 36, 38, 38)
      brandX = margin + 48
    } catch {
      brandX = margin
    }
  }
  doc.setFontSize(13)
  const company = doc.splitTextToSize(workspaceName, 300) as string[]
  put(company[0] ?? '', brandX, 52, 13, NAVY, true)
  put('Construction site reporting', brandX, 67, 8.5, MUTED)
  put('SP-' + today.replace(/-/g, ''), pageWidth - margin, 52, 10, NAVY, true, 'right')
  put(formatDate(new Date()), pageWidth - margin, 67, 8.5, MUTED, false, 'right')
  drawColor(LINE)
  doc.setLineWidth(0.8)
  doc.line(margin, 88, pageWidth - margin, 88)

  put(data.periodLabel.startsWith('Today') ? 'Daily Site Report' : 'Site Progress Report', margin, 122, 23, NAVY, true)
  doc.setFontSize(11)
  const subtitle = doc.splitTextToSize(data.projectLabel, maxWidth) as string[]
  put(subtitle[0] ?? '', margin, 141, 11, MUTED)

  const details: Array<[string, string]> = [
    ['PERIOD', data.periodLabel],
    ['PREPARED BY', preparedBy || 'Not specified'],
  ]
  fillColor(SOFT)
  doc.roundedRect(margin, 156, maxWidth, 46, 6, 6, 'F')
  details.forEach(([label, value], index) => {
    const x = margin + 14 + (index * maxWidth) / 2
    put(label, x, 174, 7, MUTED, true)
    doc.setFontSize(10)
    const lines = doc.splitTextToSize(value, maxWidth / 2 - 24) as string[]
    put(lines[0] ?? '', x, 191, 10, NAVY, true)
  })

  const figures: Array<[string, string, RGB]> = [
    [data.averageProgress + '%', 'Progress', NAVY],
    [data.completed + ' / ' + data.tasks.length, 'Tasks done', NAVY],
    [String(data.overdue.length), 'Overdue', data.overdue.length ? RED : NAVY],
    [String(delays), 'Delays or issues', delays ? AMBER : NAVY],
    [String(safety), 'Safety notes', safety ? RED : NAVY],
  ]
  const gap = 7
  const card = (maxWidth - gap * (figures.length - 1)) / figures.length
  drawColor(LINE)
  doc.setLineWidth(0.8)
  figures.forEach(([value, label, color], index) => {
    const x = margin + index * (card + gap)
    doc.roundedRect(x, 212, card, 56, 6, 6, 'S')
    put(value, x + 10, 239, 18, color, true)
    put(label, x + 10, 256, 8, MUTED)
  })
  y = 284

    if (data.aiSummary) {
    heading('Report summary')
    write(data.aiSummary, { gap: 6 })
    write(`Drafted with AI, reviewed and approved by ${preparedBy}.`, { size: 8.5, color: MUTED })
  }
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
    heading('Needs attention')
    highlights.slice(0, 6).forEach((update) => {
      const color = updateColor[update.type] ?? SLATE
      const trimmed = update.text.length > 200 ? `${update.text.slice(0, 197)}...` : update.text
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      const lines = doc.splitTextToSize(trimmed, maxWidth - 28) as string[]
      const height = 30 + lines.length * 12
      ensureSpace(height + 8)
      const top = y - 9
      fillColor(SOFT)
      doc.rect(margin, top, maxWidth, height, 'F')
      fillColor(color)
      doc.rect(margin, top, 3, height, 'F')
      put(
        `${update.type.toUpperCase()}   ${formatDate(update.createdAt)} - ${data.projectNameById[update.projectId] ?? 'Project'}`,
        margin + 14, top + 15, 7.5, color, true,
      )
      lines.forEach((line, index) => put(line, margin + 14, top + 30 + index * 12, 9, INK))
      y += height + 7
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
    const assigned = data.tasks.some((task) => task.assigneeName)
    runTable(
      ['Task', 'Project', ...(assigned ? ['Assigned to'] : []), 'Planned', 'Status'],
      data.tasks.map((task) => [
        task.title,
        task.projectName,
        ...(assigned ? [task.assigneeName ?? '-'] : []),
        task.scheduledFor ? formatDay(task.scheduledFor) : 'Not scheduled',
        taskStatusLabel(task, today),
      ]),
      assigned
        ? { statusColumn: 4, columnWidths: { 1: 95, 2: 95, 3: 75, 4: 65 } }
        : { statusColumn: 3, columnWidths: { 1: 120, 2: 80, 3: 70 } },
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

  // ----- Materials -----
  if (data.materials === null) {
    heading('Materials')
    write('Materials could not be loaded. Connect to the internet and create the report again.', { size: 9, color: MUTED, gap: 6 })
  } else if (data.materials && data.materials.length > 0) {
    heading('Materials')
    const many = data.projects.length > 1
    runTable(
      [...(many ? ['Project'] : []), 'Material', 'Unit', 'Received', 'Used', 'Left'],
      data.materials.map((row) => [...(many ? [row.project] : []), row.material, row.unit, String(row.received), String(row.used), String(row.left)]),
    )
    write('Received and Used are for the report period. Left is what was in store at the end of it.', { size: 8, color: MUTED, gap: 6 })
  }

  // ----- Attendance -----
  if (data.attendance === null) {
    heading('Attendance')
    write('Attendance could not be loaded. Connect to the internet and create the report again.', { size: 9, color: MUTED, gap: 6 })
  } else if (data.attendance && data.attendance.length > 0) {
    heading('Attendance')
    runTable(
      ['Name', 'Role', 'Days present', 'Days absent'],
      data.attendance.map((row) => [row.name, row.role, String(row.present), String(row.absent)]),
      { columnWidths: { 2: 80, 3: 80 } },
    )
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
    put('SitePulse by Bush Ventures', margin, pageHeight - 26, 8, NAVY, true)
    const brandWidth = doc.getTextWidth('SitePulse by Bush Ventures')
    put('  |  sitepulse.godwillbush.online', margin + brandWidth, pageHeight - 26, 8, MUTED)
    doc.link(margin, pageHeight - 36, 280, 14, { url: 'https://sitepulse.godwillbush.online/' })
    doc.text(`Page ${page} of ${pageCount}`, pageWidth - margin, pageHeight - 26, {
      align: 'right',
    })
  }

  return doc.output('blob')
}

// Received and used inside the period; left counts everything up to its end.
async function withMaterials(data: ReportData, organizationId: string): Promise<ReportData> {
  try {
    const ids = new Set(data.projects.map((project) => project.id))
    const upToEnd = (await loadMaterials(organizationId)).filter(
      (entry) => ids.has(entry.project_id) && (!data.toDay || entry.day <= data.toDay),
    )
    const inPeriod = new Map(stockOf(upToEnd.filter((entry) => !data.fromDay || entry.day >= data.fromDay)).map((item) => [item.key, item]))
    const materials = stockOf(upToEnd)
      .filter((item) => item.left !== 0 || inPeriod.has(item.key))
      .map((item) => ({
        project: data.projectNameById[item.projectId] ?? 'Project',
        material: item.material,
        unit: item.unit,
        received: inPeriod.get(item.key)?.received ?? 0,
        used: inPeriod.get(item.key)?.used ?? 0,
        left: item.left,
      }))
      .sort((a, b) => a.project.localeCompare(b.project))
    return { ...data, materials }
  } catch (error) {
    // Before the table exists there is simply nothing to show.
    const code = (error as { code?: string } | null)?.code
    return { ...data, materials: code === '42P01' || code === 'PGRST205' ? undefined : null }
  }
}

async function withAttendance(
  data: ReportData,
  organizationId: string,
  projectId: string,
  crew: ReportCrew[],
): Promise<ReportData> {
  const records = await loadAttendanceRange(organizationId, projectId, data.fromDay, data.toDay)
  // Offline says so in the report; before the table exists, the section is left out.
  if (!records) return { ...data, attendance: navigator.onLine ? undefined : null }
  const attendance = crew
    .map((member) => {
      // A person marked on two projects the same day still worked one day.
      const days = new Map<string, string>()
      for (const record of records) {
        if (record.crew_member_id !== member.id) continue
        if (days.get(record.day) !== 'present') days.set(record.day, record.status)
      }
      const values = [...days.values()]
      return {
        name: member.full_name,
        role: member.role,
        present: values.filter((status) => status === 'present').length,
        absent: values.filter((status) => status === 'absent').length,
      }
    })
    .filter((row) => row.present + row.absent > 0)
  return { ...data, attendance }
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
  organizationId,
  tasks,
  projects,
  updates,
  workspaceName,
  preparedBy,
  crewMembers = [],
  equipment = [],
  onOpenDailyLog,
  onReportShared,
  onSwitchWorkspace,
}: ReportsProps) {
  const [projectId, setProjectId] = useState('all')
  const [range, setRange] = useState<RangeKey>('today')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [isPreparing, setIsPreparing] = useState(false)
  const [readyFile, setReadyFile] = useState<{ file: File; signature: string } | null>(null)
  const [shareMessage, setShareMessage] = useState('')
  const [showAllOverdue, setShowAllOverdue] = useState(false)
  const reportSignature = `${projectId}|${range}|${fromDate}|${toDate}`

  const data = buildReportData(
    { tasks, projects, updates },
    projectId,
    range,
    fromDate,
    toDate,
  )

    const [approval, setApproval] = useState({ key: '', text: '' })
  const summaryKey = reportSignature + data.updates.map((u) => u.id + u.text).join()
  data.aiSummary = approval.key === summaryKey ? approval.text : ''
  const photoCount = data.updates.reduce((total, u) => total + (u.photoPaths?.length ?? 0), 0)
  const delayCount = data.updateCounts['Delay or issue'] ?? 0
  const shortRange: Record<RangeKey, string> = {
    today: 'Today', week: '7 days', month: '30 days', all: 'All', custom: 'Custom',
  }
  const figures = [
    { label: 'Progress', value: `${data.averageProgress}%`, Icon: TrendingUp, color: 'text-[#2faa3c]', alert: false },
    { label: 'Tasks done', value: `${data.completed}/${data.tasks.length}`, Icon: CheckCircle2, color: 'text-[#2faa3c]', alert: false },
    { label: 'Overdue', value: data.overdue.length, Icon: AlertTriangle, color: 'text-red-600', alert: data.overdue.length > 0 },
    { label: 'Delays', value: delayCount, Icon: Clock, color: delayCount ? 'text-amber-600' : 'text-[#3b4f8f]', alert: false },
  ]
  const contents = [
    { label: 'Tasks', count: data.tasks.length, Icon: ClipboardList },
    { label: 'Site updates', count: data.updates.length, Icon: Users },
    { label: 'Photos', count: photoCount, Icon: ImageIcon },
    { label: 'Crew and equipment', count: crewMembers.length + equipment.length, Icon: HardHat },
  ]

  // Saves the PDF on the device without opening the share window.
  async function handleExport() {
    setShareMessage('')
    setIsPreparing(true)
    try {
      const { file, missing } = await createReportFile(await withMaterials(await withAttendance(data, organizationId, projectId, crewMembers), organizationId), workspaceName, preparedBy, crewMembers, equipment)
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = file.name
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60000)
      setShareMessage(
        missing > 0
          ? `PDF saved. ${missing} photo${missing === 1 ? ' was' : 's were'} left out (no connection, or over the ${PDF_PHOTO_LIMIT}-photo limit).`
          : 'PDF saved to your downloads.',
      )
    } catch {
      setShareMessage('Could not prepare the report. Please try again.')
    } finally {
      setIsPreparing(false)
    }
  }

  async function handleShare() {
    setShareMessage('')
    setReadyFile(null)
    setIsPreparing(true)
    try {
      const { file, missing } = await createReportFile(
        await withMaterials(await withAttendance(data, organizationId, projectId, crewMembers), organizationId),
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

  const card = 'rounded-3xl border border-slate-200/70 bg-white shadow-[0_10px_30px_-20px_rgba(4,20,45,0.35)]'

  return (
    <main className="mx-auto max-w-7xl px-4 pb-4 pt-3 text-[#04142d] sm:px-5 lg:px-8 lg:py-8">
      <section className="relative -mx-4 -mt-3 overflow-hidden px-4 pb-3 pt-3 sm:-mx-5 sm:px-5 lg:mx-0 lg:px-0">
        <img src={site} alt="" className="pointer-events-none absolute bottom-0 right-0 w-[60%] max-w-[300px] opacity-45 grayscale [mask-image:linear-gradient(to_right,transparent,black_55%)]" />
        <span aria-hidden="true" className="absolute right-0 top-0 h-9 w-28 bg-[#7ae000] [clip-path:polygon(100%_0,100%_50%,0_100%)] lg:hidden" />
        <div className="relative">
          <button type="button" onClick={onSwitchWorkspace} disabled={!onSwitchWorkspace}
            className="flex max-w-[60%] items-center gap-2 rounded-full border border-slate-200 bg-white py-2 pl-4 pr-3.5 text-[13px] font-bold shadow-sm lg:hidden">
            <Building2 size={20} className="shrink-0 text-[#2f9e00]" />
            <span className="truncate">{workspaceName}</span>
            {onSwitchWorkspace && <ChevronDown size={16} className="shrink-0" />}
          </button>
          <p className="mt-4 flex items-center gap-2.5 text-xs font-bold uppercase tracking-wide">
            <span className="h-2 w-2 rounded-full bg-[#8ce600]" /> Reports
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight">Reports</h1>
          <p className="mt-1 text-sm text-[#44557a]">Track progress, view insights and download reports.</p>
          <label className="relative mt-4 flex w-fit max-w-full items-center rounded-full border border-slate-200 bg-white shadow-sm">
            <Funnel size={19} className="pointer-events-none absolute left-4" />
            <select
              aria-label="Project"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              className="min-h-11 max-w-full appearance-none truncate rounded-full bg-transparent pl-12 pr-10 text-[13px] font-bold outline-none"
            >
              <option value="all">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
            <ChevronDown size={17} className="pointer-events-none absolute right-4" />
          </label>
        </div>
      </section>

      <div role="group" aria-label="Report period" className="flex rounded-full border border-slate-200 bg-white p-1 shadow-sm lg:max-w-xl">
        {rangeOptions.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={range === option.id}
            onClick={() => setRange(option.id)}
            className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-[13px] font-bold ${
              range === option.id
                ? 'flex-[1.5] border-b-4 border-[#8ce600] bg-[#04162e] text-white'
                : 'flex-1'
            }`}
          >
            {range === option.id && <CalendarDays size={16} className="hidden shrink-0 min-[360px]:block" />}
            {shortRange[option.id]}
          </button>
        ))}
      </div>

      {range === 'custom' && (
        <div className="mt-3 grid grid-cols-2 gap-3 lg:max-w-lg">
          <label className="block min-w-0 text-sm font-semibold">
            From
            <input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 font-normal" />
          </label>
          <label className="block min-w-0 text-sm font-semibold">
            To
            <input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 font-normal" />
          </label>
        </div>
      )}
      <p className="my-3 flex items-center gap-2 text-[13px] font-semibold">
        <CalendarDays size={17} /> {data.periodLabel}
      </p>

      <section className="mb-3 grid grid-cols-4 gap-2">
        {figures.map(({ label, value, Icon, color, alert }) => (
          <div key={label} className={`flex min-w-0 flex-col items-center rounded-2xl border px-1 py-3 text-center shadow-sm ${alert ? 'border-red-100 bg-red-50' : 'border-slate-200/70 bg-white'}`}>
            <Icon size={28} className={color} />
            <p className="mt-1.5 text-2xl font-extrabold leading-none">{value}</p>
            <p className="mt-1.5 text-xs text-[#44557a]">{label}</p>
          </div>
        ))}
      </section>

      <AiSummary
        key={summaryKey}
        data={data}
        approved={Boolean(data.aiSummary)}
        onApprove={(text) => { setApproval({ key: summaryKey, text }); setReadyFile(null) }}
      />

      <section className={`${card} mb-3 px-4 pb-1 pt-3`}>
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <h2 className="flex items-center gap-3 font-bold">
            <BarChart3 size={22} /> In this report
          </h2>
          <button type="button" onClick={() => void handleExport()} disabled={isPreparing}
            className="flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 text-[13px] font-bold disabled:opacity-60">
            <Download size={17} /> Export PDF
          </button>
        </div>
        <dl>
          {contents.map(({ label, count, Icon }) => (
            <div key={label} className="flex items-center gap-3 border-t border-slate-100 py-3 text-sm">
              <Icon size={20} />
              <dt className="flex-1">{label}</dt>
              <dd className="font-extrabold">{count}</dd>
            </div>
          ))}
        </dl>
      </section>

      {data.overdue.length > 0 && (
        <section className="mb-3 rounded-3xl border border-red-100 bg-red-50 p-4">
          <button type="button" onClick={() => setShowAllOverdue(!showAllOverdue)} aria-expanded={showAllOverdue} className="flex w-full items-center gap-3 text-left">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
              <AlertTriangle size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Overdue tasks</span>
              <span className="block text-xs text-[#44557a]">Planned dates that have already passed</span>
            </span>
            <span className="shrink-0 rounded-full bg-red-800 px-3 py-1.5 text-xs font-bold text-white">{data.overdue.length} overdue</span>
            <ChevronRight size={20} className={`shrink-0 text-red-700 ${showAllOverdue ? 'rotate-90' : ''}`} />
          </button>
          <ul className="mt-3 space-y-2">
            {data.overdue.slice(0, showAllOverdue ? 20 : 1).map((task, index) => (
              <li key={`${task.title}-${index}`} className="flex flex-wrap items-end justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{task.title}</span>
                  <span className="block truncate text-xs text-[#44557a]">{task.projectName}</span>
                </span>
                <span className="text-xs font-bold text-red-700">
                  Due {task.scheduledFor ? formatDay(task.scheduledFor) : ''}
                </span>
              </li>
            ))}
          </ul>
          {showAllOverdue && data.overdue.length > 20 && (
            <p className="mt-2 text-xs text-[#44557a]">and {data.overdue.length - 20} more in the PDF.</p>
          )}
        </section>
      )}

      {shareMessage && (
        <p role="status" className="mb-2 rounded-xl bg-amber-50 p-2 text-xs text-amber-900">{shareMessage}</p>
      )}
      {readyFile && readyFile.signature === reportSignature ? (
        <button type="button" onClick={() => void sendReadyFile()}
          className="min-h-14 w-full rounded-full bg-[#8ce600] text-base font-extrabold lg:max-w-md">
          PDF ready · Send it
        </button>
      ) : (
        <button type="button" onClick={() => void handleShare()} disabled={isPreparing}
          className="flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-[#8ce600] text-base font-extrabold shadow-[0_10px_24px_-14px_rgba(60,140,0,0.8)] disabled:opacity-60 lg:max-w-md">
          <Share2 size={20} />
          {isPreparing ? 'Preparing PDF…' : 'Share PDF report'}
          <ChevronRight size={20} />
        </button>
      )}

      <section className="mt-4 hidden gap-4 lg:mt-5 lg:grid lg:grid-cols-[1fr_1.2fr] lg:gap-5">
        <div className="space-y-4 lg:space-y-5">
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