import { supabase } from './supabase'

export type SiteUpdateRecord = {
  id: string
  organization_id: string
  project_id: string
  update_type: string
  body: string
  created_by: string | null
  created_at: string
}

type CreateSiteUpdateInput = {
  organizationId: string
  projectId: string
  updateType: string
  body: string
}

const siteUpdateColumns =
  'id, organization_id, project_id, update_type, body, created_by, created_at'

export async function loadSiteUpdates(
  organizationId: string,
): Promise<SiteUpdateRecord[]> {
  if (!organizationId) {
    throw new Error('A workspace is required to load site updates.')
  }

  const { data, error } = await supabase
    .from('site_updates')
    .select(siteUpdateColumns)
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })

  if (error) throw error

  return (data ?? []) as SiteUpdateRecord[]
}

export async function createSiteUpdate(
  input: CreateSiteUpdateInput,
): Promise<SiteUpdateRecord> {
  const body = input.body.trim()
  const updateType = input.updateType.trim()

  if (!input.organizationId) {
    throw new Error('A workspace is required to save a site update.')
  }

  if (!input.projectId) {
    throw new Error('Choose a project for this site update.')
  }

  if (!body || !updateType) {
    throw new Error('Enter the update details and choose an update type.')
  }

  const { data, error } = await supabase
    .from('site_updates')
    .insert({
      organization_id: input.organizationId,
      project_id: input.projectId,
      update_type: updateType,
      body,
    })
    .select(siteUpdateColumns)
    .single()

  if (error) throw error

  return data as SiteUpdateRecord
}