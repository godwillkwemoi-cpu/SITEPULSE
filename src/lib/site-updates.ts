import { supabase } from './supabase'
import { PHOTO_BUCKET, flushOutbox, remember, save, withPending } from './offline'

export { PHOTO_BUCKET }
export const MAX_PHOTOS_PER_UPDATE = 4

export type SiteUpdateRecord = {
  id: string
  organization_id: string
  project_id: string
  update_type: string
  body: string
  created_by: string | null
  created_at: string
  photo_paths: string[] | null
}

type CreateSiteUpdateInput = {
  organizationId: string
  projectId: string
  updateType: string
  body: string
  photos?: Blob[]
}

const siteUpdateColumns =
  'id, organization_id, project_id, update_type, body, created_by, created_at, photo_paths'

export async function loadSiteUpdates(
  organizationId: string,
): Promise<SiteUpdateRecord[]> {
  if (!organizationId) {
    throw new Error('A workspace is required to load site updates.')
  }

  await flushOutbox()

  const { data, error } = await supabase
    .from('site_updates')
    .select(siteUpdateColumns)
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })

  if (error) throw error

  return withPending((data ?? []) as SiteUpdateRecord[], 'site_updates', organizationId, (row) => ({
    ...(row as unknown as SiteUpdateRecord),
    // Photos still on the phone have no online link yet.
    photo_paths: [],
  }))
}

// Shrinks a phone photo to about 1600 px on its longest side as a JPEG.
export async function compressImage(
  file: File,
  maxSide = 1600,
  quality = 0.75,
): Promise<Blob> {
  if (typeof createImageBitmap !== 'function') {
    if (file.size <= 5 * 1024 * 1024) return file
    throw new Error('This browser cannot shrink photos. Choose a smaller photo.')
  }

  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) {
    bitmap.close()
    throw new Error('Could not prepare the photo. Try another one.')
  }
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality),
  )
  if (!blob) throw new Error('Could not prepare the photo. Try another one.')
  return blob
}

// The bucket is private, so photos are shown through short-lived links.
export async function getPhotoUrls(
  paths: string[],
  expiresInSeconds = 3600,
): Promise<Record<string, string>> {
  if (paths.length === 0) return {}

  const { data, error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .createSignedUrls(paths, expiresInSeconds)

  if (error) throw error

  const urls: Record<string, string> = {}
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) urls[item.path] = item.signedUrl
  }
  return urls
}

export async function createSiteUpdate(
  input: CreateSiteUpdateInput,
): Promise<SiteUpdateRecord> {
  const body = input.body.trim()
  const updateType = input.updateType.trim()
  const blobs = input.photos ?? []

  if (!input.organizationId) {
    throw new Error('A workspace is required to save a site update.')
  }

  if (!input.projectId) {
    throw new Error('Choose a project for this site update.')
  }

  if (!body || !updateType) {
    throw new Error('Enter the update details and choose an update type.')
  }

  if (blobs.length > MAX_PHOTOS_PER_UPDATE) {
    throw new Error(`Add at most ${MAX_PHOTOS_PER_UPDATE} photos to one update.`)
  }

  // Files are stored as <organization_id>/<project_id>/<random name>.jpg
  const photos = blobs.map((blob) => ({
    path: `${input.organizationId}/${input.projectId}/${crypto.randomUUID()}.jpg`,
    blob,
  }))
  const row = {
    id: crypto.randomUUID(),
    organization_id: input.organizationId,
    project_id: input.projectId,
    update_type: updateType,
    body,
    photo_paths: photos.map((photo) => photo.path),
    created_at: new Date().toISOString(),
  }

  const saved = await save({ kind: 'insert', table: 'site_updates', row, photos })
  const record = (saved ?? { ...row, created_by: null, photo_paths: [] }) as SiteUpdateRecord
  remember(`updates.${input.organizationId}`, record)
  return record
}
