import { supabase } from './supabase'
import { PHOTO_BUCKET, flushOutbox, readList, remember, save, withPending } from './offline'

export type MaterialKind = 'received' | 'used'

export type MaterialEntry = {
  id: string
  organization_id: string
  project_id: string
  material: string
  unit: string
  kind: MaterialKind
  quantity: number
  note: string | null
  photo_path: string | null
  low_at: number | null
  day: string
  created_at: string
  pending?: boolean
}

export type Stock = {
  key: string
  projectId: string
  material: string
  unit: string
  received: number
  used: number
  left: number
  lowAt: number | null
}

const columns = 'id, organization_id, project_id, material, unit, kind, quantity, note, photo_path, low_at, day, created_at'
const cacheKey = (organizationId: string) => `materials.${organizationId}`
const round = (value: number) => Math.round(value * 100) / 100

export const stockKey = (material: string, unit: string) => `${material.trim().toLowerCase()}|${unit}`

function store(organizationId: string, list: MaterialEntry[]) {
  try {
    localStorage.setItem(`sitepulse.cache.${cacheKey(organizationId)}`, JSON.stringify(list))
  } catch {
    // Storage full; the server or the outbox still has the record.
  }
}

function withWaiting(list: MaterialEntry[], organizationId: string) {
  return withPending(list, 'material_entries', organizationId, (row) => ({ ...(row as unknown as MaterialEntry), pending: true }))
}

export function cachedMaterials(organizationId: string): MaterialEntry[] {
  return readList<MaterialEntry>(cacheKey(organizationId))
}

export async function loadMaterials(organizationId: string): Promise<MaterialEntry[]> {
  if (!navigator.onLine) {
    return withWaiting(cachedMaterials(organizationId).filter((entry) => !entry.pending), organizationId)
  }
  await flushOutbox()
  const rows: MaterialEntry[] = []
  // The server answers with at most 1000 rows at a time, so read every page.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('material_entries')
      .select(columns)
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + 999)
    if (error) throw error
    rows.push(...((data ?? []) as MaterialEntry[]))
    if ((data ?? []).length < 1000) break
  }
  const list = await withWaiting(rows, organizationId)
  store(organizationId, list)
  return list
}

export async function addMaterial(
  input: Omit<MaterialEntry, 'id' | 'created_at' | 'photo_path' | 'pending'>,
  photo?: Blob,
) {
  const id = crypto.randomUUID()
  const path = photo ? `${input.organization_id}/${input.project_id}/${crypto.randomUUID()}.jpg` : null
  const row = { ...input, id, photo_path: path, created_at: new Date().toISOString() }
  const saved = await save({
    kind: 'insert',
    table: 'material_entries',
    row,
    photos: photo && path ? [{ path, blob: photo }] : undefined,
  })
  remember<MaterialEntry>(cacheKey(input.organization_id), { ...row, pending: !saved })
}

export async function deleteMaterial(entry: MaterialEntry) {
  const { data, error } = await supabase.from('material_entries').delete().eq('id', entry.id).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('You are not allowed to delete this record.')
  if (entry.photo_path) await supabase.storage.from(PHOTO_BUCKET).remove([entry.photo_path])
  store(entry.organization_id, cachedMaterials(entry.organization_id).filter((item) => item.id !== entry.id))
}

/** Adds up what came in and what was used, for each material on each project. */
export function stockOf(entries: MaterialEntry[]): Stock[] {
  const totals = new Map<string, Stock>()
  // Oldest first, so the newest spelling and warning level win.
  for (const entry of [...entries].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))) {
    const key = `${entry.project_id}|${stockKey(entry.material, entry.unit)}`
    const item = totals.get(key) ?? { key, projectId: entry.project_id, material: entry.material, unit: entry.unit, received: 0, used: 0, left: 0, lowAt: null }
    item.material = entry.material
    item[entry.kind] = round(item[entry.kind] + Number(entry.quantity))
    item.left = round(item.received - item.used)
    if (entry.low_at != null) item.lowAt = Number(entry.low_at)
    totals.set(key, item)
  }
  return [...totals.values()].sort((a, b) => a.material.localeCompare(b.material))
}

export const isLow = (stock: Stock) => stock.left <= 0 || (stock.lowAt != null && stock.left <= stock.lowAt)
