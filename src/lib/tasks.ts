import { supabase } from './supabase'

export type TaskStatus = 'planned' | 'in_progress' | 'completed'

export type Task = {
  id: string
  organization_id: string
  project_id: string
  title: string
  description: string
  status: TaskStatus
  scheduled_for: string | null
  created_at: string
}

type CreateTaskInput = {
  organizationId: string
  projectId: string
  title: string
  description: string
  scheduledFor?: string | null
}

const taskColumns =
  'id, organization_id, project_id, title, description, status, scheduled_for, created_at'

export async function loadTasks(organizationId: string): Promise<Task[]> {
  if (!organizationId) {
    throw new Error('A workspace is required to load tasks.')
  }

  const { data, error } = await supabase
    .from('tasks')
    .select(taskColumns)
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })

  if (error) {
    throw error
  }

  return (data ?? []) as Task[]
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

  const { data, error } = await supabase
    .from('tasks')
    .insert({
      organization_id: input.organizationId,
      project_id: input.projectId,
      title,
      description,
      status: 'planned',
      scheduled_for: input.scheduledFor || null,
    })
    .select(taskColumns)
    .single()

  if (error) {
    throw error
  }

  return data as Task
}

export async function updateTaskStatus(
  taskId: string,
  status: TaskStatus,
): Promise<Task> {
  if (!taskId) {
    throw new Error('A task is required to update its status.')
  }

  const { data, error } = await supabase
    .from('tasks')
    .update({ status })
    .eq('id', taskId)
    .select(taskColumns)
    .single()

  if (error) {
    throw error
  }

  return data as Task
}

export async function updateTaskDetails(input: {
  taskId: string
  title: string
  description: string
  scheduledFor: string | null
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

  const { data, error } = await supabase
    .from('tasks')
    .update({
      title,
      description,
      scheduled_for: input.scheduledFor?.trim() || null,
    })
    .eq('id', input.taskId)
    .select(taskColumns)
    .single()

  if (error) {
    throw error
  }

  return data as Task
}
