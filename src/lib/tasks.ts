import { supabase } from './supabase'
import { flushOutbox, readList, remember, save, withPending } from './offline'

export type TaskStatus = 'planned' | 'in_progress' | 'complete'

export type Task = {
  id: string
  organization_id: string
  project_id: string
  title: string
  description: string
  status: TaskStatus
  scheduled_for: string | null
  created_at: string
  assigned_to?: string | null
}

type CreateTaskInput = {
  organizationId: string
  projectId: string
  title: string
  description: string
  scheduledFor?: string | null
  assignedTo?: string | null
}

const taskColumns =
  'id, organization_id, project_id, title, description, status, scheduled_for, created_at'

export async function loadTasks(organizationId: string): Promise<Task[]> {
  if (!organizationId) {
    throw new Error('A workspace is required to load tasks.')
  }

  await flushOutbox()

  const query = (columns: string) =>
    supabase
      .from('tasks')
      .select(columns)
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })

  let { data, error } = await query(`${taskColumns}, assigned_to`)
  // Before the assignment SQL has been run the column does not exist yet.
  if (error && (error.code === '42703' || /assigned_to/.test(error.message))) {
    ;({ data, error } = await query(taskColumns))
  }

  if (error) {
    throw error
  }

  return withPending((data ?? []) as unknown as Task[], 'tasks', organizationId, (row) => row as unknown as Task)
}

export async function createTask(input: CreateTaskInput): Promise<Task> {
  const title = input.title.trim()
  const description = input.description.trim()

  if (!input.organizationId) {
    throw new Error('A workspace is required to create a task.')
  }

  if (!input.projectId) {
    throw new Error('Choose a project for this task.')
  }

  if (!title) {
    throw new Error('Enter a task title.')
  }

  const row = {
    id: crypto.randomUUID(),
    organization_id: input.organizationId,
    project_id: input.projectId,
    title,
    description,
    status: 'planned' as const,
    scheduled_for: input.scheduledFor || null,
    created_at: new Date().toISOString(),
    ...(input.assignedTo ? { assigned_to: input.assignedTo } : {}),
  }

  const saved = await save({ kind: 'insert', table: 'tasks', row })
  const task = (saved ?? row) as Task
  remember(`tasks.${task.organization_id}`, task)
  return task
}

// Finds the saved copy of a task in whichever workspace it belongs to.
function cachedTask(taskId: string): Task | undefined {
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith('sitepulse.cache.tasks.')) continue
    const found = readList<Task>(key.replace('sitepulse.cache.', '')).find((t) => t.id === taskId)
    if (found) return found
  }
  return undefined
}

async function changeTask(taskId: string, patch: Partial<Task>): Promise<Task> {
  const before = cachedTask(taskId)
  const saved = await save({ kind: 'update', table: 'tasks', id: taskId, patch })
  const task = (saved ?? (before && { ...before, ...patch })) as Task | undefined
  if (!task) throw new Error('Saved on this phone. It will show after you reconnect.')
  remember(`tasks.${task.organization_id}`, task)
  return task
}

export async function updateTaskStatus(
  taskId: string,
  status: TaskStatus,
): Promise<Task> {
  if (!taskId) {
    throw new Error('A task is required to update its status.')
  }

  return changeTask(taskId, { status })
}

export async function updateTaskDetails(input: {
  taskId: string
  title: string
  description: string
  scheduledFor: string | null
  assignedTo?: string | null
}): Promise<Task> {
  const title = input.title.trim()
  const description = input.description.trim()

  if (!input.taskId) {
    throw new Error('A task is required to update its details.')
  }

  if (!title) {
    throw new Error('Enter a task title.')
  }

  if (!description) {
    throw new Error('Enter task notes or a location.')
  }

  return changeTask(input.taskId, {
    title,
    description,
    scheduled_for: input.scheduledFor?.trim() || null,
    ...(input.assignedTo !== undefined ? { assigned_to: input.assignedTo } : {}),
  })
}
