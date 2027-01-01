import { supabase } from './supabase'
import { flushOutbox, pendingOperations, save } from './offline'

export type AttendanceStatus = 'present' | 'absent'
export type Marks = Record<string, AttendanceStatus>
export type AttendanceRecord = { project_id: string; crew_member_id: string; day: string; status: AttendanceStatus }

const cacheKey = (projectId: string, day: string) => `sitepulse.cache.attendance.${projectId}.${day}`

export function cachedMarks(projectId: string, day: string): Marks {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(projectId, day)) ?? '{}') as Marks
  } catch {
    return {}
  }
}

function cacheMarks(projectId: string, day: string, marks: Marks) {
  try {
    localStorage.setItem(cacheKey(projectId, day), JSON.stringify(marks))
  } catch {
    // Storage full; the server or the outbox still has the record.
  }
}

// Marks saved on this phone that have not reached the server yet.
async function waiting(): Promise<AttendanceRecord[]> {
  const records: AttendanceRecord[] = []
  for (const item of await pendingOperations()) {
    if (item.table === 'attendance' && item.kind === 'insert') records.push(item.row as unknown as AttendanceRecord)
  }
  return records
}

export async function loadMarks(projectId: string, day: string): Promise<Marks> {
  let marks = cachedMarks(projectId, day)
  if (navigator.onLine) {
    await flushOutbox()
    const { data, error } = await supabase
      .from('attendance')
      .select('crew_member_id, status')
      .eq('project_id', projectId)
      .eq('day', day)
    if (error) throw error
    marks = {}
    for (const row of (data ?? []) as AttendanceRecord[]) marks[row.crew_member_id] = row.status
  }
  for (const row of await waiting()) {
    if (row.project_id === projectId && row.day === day) marks[row.crew_member_id] = row.status
  }
  cacheMarks(projectId, day, marks)
  return marks
}

export async function markAttendance(
  organizationId: string,
  projectId: string,
  memberId: string,
  day: string,
  status: AttendanceStatus,
) {
  await save({
    kind: 'insert',
    table: 'attendance',
    row: { id: crypto.randomUUID(), organization_id: organizationId, project_id: projectId, crew_member_id: memberId, day, status },
  })
  cacheMarks(projectId, day, { ...cachedMarks(projectId, day), [memberId]: status })
}

/** Records for a report. Returns null when they cannot be loaded. */
export async function loadAttendanceRange(
  organizationId: string,
  projectId: string,
  from: string,
  to: string,
): Promise<AttendanceRecord[] | null> {
  if (!navigator.onLine) return null
  let query = supabase
    .from('attendance')
    .select('project_id, crew_member_id, day, status')
    .eq('organization_id', organizationId)
  if (projectId !== 'all') query = query.eq('project_id', projectId)
  if (from) query = query.gte('day', from)
  if (to) query = query.lte('day', to)
  const { data, error } = await query.limit(5000)
  return error ? null : ((data ?? []) as AttendanceRecord[])
}
