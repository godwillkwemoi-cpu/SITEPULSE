import { supabase } from './supabase'

export type CrewStatus = 'active' | 'inactive'

export type CrewMember = {
  id: string
  organization_id: string
  full_name: string
  role: string
  phone: string | null
  status: CrewStatus
  created_by: string | null
  created_at: string
}

export type EquipmentStatus =
  | 'available'
  | 'in_use'
  | 'maintenance'
  | 'retired'

export type EquipmentRecord = {
  id: string
  organization_id: string
  name: string
  equipment_type: string
  asset_tag: string | null
  status: EquipmentStatus
  created_by: string | null
  created_at: string
}

type CreateCrewMemberInput = {
  organizationId: string
  fullName: string
  role: string
  phone?: string
}

type CreateEquipmentInput = {
  organizationId: string
  name: string
  equipmentType: string
  assetTag?: string
}

const crewColumns =
  'id, organization_id, full_name, role, phone, status, created_by, created_at'

const equipmentColumns =
  'id, organization_id, name, equipment_type, asset_tag, status, created_by, created_at'

export async function loadCrewMembers(
  organizationId: string,
): Promise<CrewMember[]> {
  if (!organizationId) {
    throw new Error('A workspace is required to load crew members.')
  }

  const { data, error } = await supabase
    .from('crew_members')
    .select(crewColumns)
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })

  if (error) throw error

  return (data ?? []) as CrewMember[]
}

export async function createCrewMember(
  input: CreateCrewMemberInput,
): Promise<CrewMember> {
  const fullName = input.fullName.trim()
  const role = input.role.trim()
  const phone = input.phone?.trim() || null

  if (!input.organizationId) {
    throw new Error('A workspace is required to add a crew member.')
  }

  if (!fullName) {
    throw new Error('Enter the crew member’s name.')
  }

  if (!role) {
    throw new Error('Enter the crew member’s role.')
  }

  const { data, error } = await supabase
    .from('crew_members')
    .insert({
      organization_id: input.organizationId,
      full_name: fullName,
      role,
      phone,
    })
    .select(crewColumns)
    .single()

  if (error) throw error

  return data as CrewMember
}

export async function updateCrewMemberStatus(
  memberId: string,
  status: CrewStatus,
): Promise<CrewMember> {
  if (!memberId) throw new Error('A crew member is required.')

  const { data, error } = await supabase
    .from('crew_members')
    .update({ status })
    .eq('id', memberId)
    .select(crewColumns)
    .single()

  if (error) throw error

  return data as CrewMember
}

export async function deleteCrewMember(memberId: string): Promise<void> {
  if (!memberId) throw new Error('A crew member is required.')

  const { error } = await supabase
    .from('crew_members')
    .delete()
    .eq('id', memberId)

  if (error) throw error
}

export async function loadEquipment(
  organizationId: string,
): Promise<EquipmentRecord[]> {
  if (!organizationId) {
    throw new Error('A workspace is required to load equipment.')
  }

  const { data, error } = await supabase
    .from('equipment')
    .select(equipmentColumns)
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })

  if (error) throw error

  return (data ?? []) as EquipmentRecord[]
}

export async function createEquipment(
  input: CreateEquipmentInput,
): Promise<EquipmentRecord> {
  const name = input.name.trim()
  const equipmentType = input.equipmentType.trim()
  const assetTag = input.assetTag?.trim() || null

  if (!input.organizationId) {
    throw new Error('A workspace is required to add equipment.')
  }

  if (!name) {
    throw new Error('Enter an equipment name.')
  }

  if (!equipmentType) {
    throw new Error('Enter the equipment type.')
  }

  const { data, error } = await supabase
    .from('equipment')
    .insert({
      organization_id: input.organizationId,
      name,
      equipment_type: equipmentType,
      asset_tag: assetTag,
    })
    .select(equipmentColumns)
    .single()

  if (error) throw error

  return data as EquipmentRecord
}

export async function updateEquipmentStatus(
  equipmentId: string,
  status: EquipmentStatus,
): Promise<EquipmentRecord> {
  if (!equipmentId) throw new Error('An equipment record is required.')

  const { data, error } = await supabase
    .from('equipment')
    .update({ status })
    .eq('id', equipmentId)
    .select(equipmentColumns)
    .single()

  if (error) throw error

  return data as EquipmentRecord
}

export async function deleteEquipment(equipmentId: string): Promise<void> {
  if (!equipmentId) throw new Error('An equipment record is required.')

  const { error } = await supabase
    .from('equipment')
    .delete()
    .eq('id', equipmentId)

  if (error) throw error
}