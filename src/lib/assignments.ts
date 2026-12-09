import { supabase } from './supabase'

export type CrewAssignment = {
  id: string
  organization_id: string
  project_id: string
  crew_member_id: string
  assigned_on: string
  released_on: string | null
  created_by: string | null
  created_at: string
}

export type EquipmentAssignment = {
  id: string
  organization_id: string
  project_id: string
  equipment_id: string
  assigned_on: string
  released_on: string | null
  created_by: string | null
  created_at: string
}

const crewAssignmentColumns =
  'id, organization_id, project_id, crew_member_id, assigned_on, released_on, created_by, created_at'

const equipmentAssignmentColumns =
  'id, organization_id, project_id, equipment_id, assigned_on, released_on, created_by, created_at'

export async function loadCrewAssignments(
  organizationId: string,
  projectId: string,
): Promise<CrewAssignment[]> {
  if (!organizationId || !projectId) {
    throw new Error('Choose a workspace and project to load crew assignments.')
  }

  const { data, error } = await supabase
    .from('project_crew_assignments')
    .select(crewAssignmentColumns)
    .eq('organization_id', organizationId)
    .eq('project_id', projectId)
    .is('released_on', null)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as CrewAssignment[]
}

export async function assignCrewMember(
  organizationId: string,
  projectId: string,
  crewMemberId: string,
): Promise<CrewAssignment> {
  if (!organizationId || !projectId || !crewMemberId) {
    throw new Error('Choose a workspace, project, and crew member.')
  }

  const { data, error } = await supabase
    .from('project_crew_assignments')
    .upsert(
      {
        organization_id: organizationId,
        project_id: projectId,
        crew_member_id: crewMemberId,
        released_on: null,
      },
      {
        onConflict:
          'organization_id,project_id,crew_member_id,assigned_on',
      },
    )
    .select(crewAssignmentColumns)
    .single()

  if (error) throw error
  return data as CrewAssignment
}

export async function releaseCrewAssignment(
  assignmentId: string,
): Promise<void> {
  if (!assignmentId) throw new Error('Choose a crew assignment to release.')

  const today = new Date().toISOString().slice(0, 10)

  const { error } = await supabase
    .from('project_crew_assignments')
    .update({ released_on: today })
    .eq('id', assignmentId)

  if (error) throw error
}

export async function loadEquipmentAssignments(
  organizationId: string,
  projectId: string,
): Promise<EquipmentAssignment[]> {
  if (!organizationId || !projectId) {
    throw new Error('Choose a workspace and project to load equipment assignments.')
  }

  const { data, error } = await supabase
    .from('project_equipment_assignments')
    .select(equipmentAssignmentColumns)
    .eq('organization_id', organizationId)
    .eq('project_id', projectId)
    .is('released_on', null)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as EquipmentAssignment[]
}

export async function assignEquipment(
  organizationId: string,
  projectId: string,
  equipmentId: string,
): Promise<EquipmentAssignment> {
  if (!organizationId || !projectId || !equipmentId) {
    throw new Error('Choose a workspace, project, and equipment item.')
  }

  const { data, error } = await supabase
    .from('project_equipment_assignments')
    .upsert(
      {
        organization_id: organizationId,
        project_id: projectId,
        equipment_id: equipmentId,
        released_on: null,
      },
      {
        onConflict:
          'organization_id,project_id,equipment_id,assigned_on',
      },
    )
    .select(equipmentAssignmentColumns)
    .single()

  if (error) throw error
  return data as EquipmentAssignment
}

export async function releaseEquipmentAssignment(
  assignmentId: string,
): Promise<void> {
  if (!assignmentId) {
    throw new Error('Choose an equipment assignment to release.')
  }

  const today = new Date().toISOString().slice(0, 10)

  const { error } = await supabase
    .from('project_equipment_assignments')
    .update({ released_on: today })
    .eq('id', assignmentId)

  if (error) throw error
}