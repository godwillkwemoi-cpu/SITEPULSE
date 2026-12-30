import { supabase } from './supabase'
import { flushOutbox, readList, remember, save, withPending } from './offline'

export type Project = {
  id: string
  name: string
  location: string
  progress: number
  status: string
  statusColor: string
  tasks: number
  crew: number
  createdAt?: string
}

type ProjectRow = {
  id: string
  name: string
  location: string
  progress: number
  status: 'active' | 'on_track' | 'on_hold' | 'completed'
  created_at: string
}

const projectColumns = 'id, name, location, progress, status, created_at'

function statusLabel(status: ProjectRow['status']) {
  switch (status) {
    case 'on_track':
      return 'On track'
    case 'on_hold':
      return 'On hold'
    case 'completed':
      return 'Completed'
    default:
      return 'Active'
  }
}

function statusColor(status: ProjectRow['status']) {
  switch (status) {
    case 'completed':
      return 'bg-emerald-100 text-emerald-800'
    case 'on_hold':
      return 'bg-amber-100 text-amber-800'
    case 'on_track':
      return 'bg-sky-100 text-sky-800'
    default:
      return 'bg-lime-100 text-lime-800'
  }
}

function toProject(row: ProjectRow): Project {
  return {
    id: row.id,
    name: row.name,
    location: row.location,
    progress: row.progress,
    status: statusLabel(row.status),
    statusColor: statusColor(row.status),
    // These counters will come from Supabase when tasks and crew are connected.
    tasks: 0,
    crew: 0,
    createdAt: row.created_at,
  }
}

export async function loadProjects(organizationId: string): Promise<Project[]> {
  await flushOutbox()

  const { data, error } = await supabase
    .from('projects')
    .select(projectColumns)
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })

  if (error) throw error

  return withPending(
    ((data ?? []) as ProjectRow[]).map(toProject),
    'projects',
    organizationId,
    (row) => toProject(row as unknown as ProjectRow),
  )
}

export async function createProject(
  organizationId: string,
  name: string,
  location: string,
): Promise<Project> {
  // The phone chooses the ID, so tasks can be added to this project while offline.
  const row = {
    id: crypto.randomUUID(),
    organization_id: organizationId,
    name: name.trim(),
    location: location.trim(),
  }

  const saved = await save({ kind: 'insert', table: 'projects', row })
  const project = toProject(
    (saved ?? { ...row, progress: 0, status: 'active', created_at: new Date().toISOString() }) as ProjectRow,
  )
  remember(`projects.${organizationId}`, project)
  return project
}

export async function updateProjectProgress(
  organizationId: string,
  projectId: string,
  progress: number,
): Promise<number> {
  await save({ kind: 'update', table: 'projects', id: projectId, patch: { progress } })
  const cached = readList<Project>(`projects.${organizationId}`).find((p) => p.id === projectId)
  if (cached) remember(`projects.${organizationId}`, { ...cached, progress })
  return progress
}
