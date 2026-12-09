import { supabase } from './supabase'

export type Project = {
  id: string
  name: string
  location: string
  progress: number
  status: string
  statusColor: string
  tasks: number
  crew: number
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
  }
}

export async function loadProjects(organizationId: string): Promise<Project[]> {
  const { data, error } = await supabase
    .from('projects')
    .select(projectColumns)
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })

  if (error) throw error

  return ((data ?? []) as ProjectRow[]).map(toProject)
}

export async function createProject(
  organizationId: string,
  name: string,
  location: string,
): Promise<Project> {
  const { data, error } = await supabase
    .from('projects')
    .insert({
      organization_id: organizationId,
      name: name.trim(),
      location: location.trim(),
    })
    .select(projectColumns)
    .single()

  if (error) throw error

  return toProject(data as ProjectRow)
}