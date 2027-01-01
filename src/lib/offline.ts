// Saves work on the phone when there is no internet, then uploads it later, in order.
import { supabase } from './supabase'

export const PHOTO_BUCKET = 'site-photos'

type Row = Record<string, unknown>
type Table = 'projects' | 'tasks' | 'site_updates' | 'attendance' | 'material_entries'

export type Operation =
  | { kind: 'insert'; table: Table; row: Row & { id: string }; photos?: { path: string; blob: Blob }[] }
  | { kind: 'update'; table: Table; id: string; patch: Row }

export type Queued = Operation & { seq?: number; userId: string; error?: string }

// ---------- storage on the phone (IndexedDB can hold photos) ----------

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('sitepulse-offline', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb()
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction('outbox', mode)
    const request = run(transaction.objectStore('outbox'))
    transaction.oncomplete = () => {
      db.close()
      resolve(request.result as T)
    }
    transaction.onerror = transaction.onabort = () => {
      db.close()
      reject(new Error('This phone could not store the item. Free some space and try again.'))
    }
  })
}

// Read the saved login directly: asking Supabase can hang while offline.
function storedUserId(): string {
  for (const storage of [localStorage, sessionStorage]) {
    const key = Object.keys(storage).find((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
    if (!key) continue
    try {
      const id = JSON.parse(storage.getItem(key) ?? 'null')?.user?.id
      if (id) return id as string
    } catch {
      // Ignore a damaged entry.
    }
  }
  return ''
}

export async function pendingOperations(): Promise<Queued[]> {
  try {
    const all = await withStore<Queued[]>('readonly', (store) => store.getAll())
    const userId = storedUserId()
    return all.filter((item) => item.userId === userId)
  } catch {
    return []
  }
}

const listeners = new Set<(count: number) => void>()

async function notify() {
  const count = (await pendingOperations()).length
  listeners.forEach((listener) => listener(count))
}

export function onPendingChange(listener: (count: number) => void) {
  listeners.add(listener)
  void notify()
  return () => {
    listeners.delete(listener)
  }
}

// ---------- sending to Supabase ----------

function isNetworkError(error: unknown) {
  const message = String((error as { message?: unknown } | null)?.message ?? error)
  return !navigator.onLine || /failed to fetch|load failed|networkerror|network request failed|fetch failed|timeout|abort/i.test(message)
}

async function send(operation: Operation): Promise<Row | null> {
  if (operation.kind === 'update') {
    const { data, error } = await supabase
      .from(operation.table)
      .update(operation.patch)
      .eq('id', operation.id)
      .select()
      .single()
    if (error) throw error
    return data as Row
  }

  // One record per person per day: marking again replaces the earlier answer.
  if (operation.table === 'attendance') {
    const values: Row = { ...operation.row }
    delete values.id
    const { error } = await supabase.from('attendance').upsert(values, { onConflict: 'project_id,crew_member_id,day' })
    if (error) throw error
    return operation.row
  }

  for (const photo of operation.photos ?? []) {
    const { error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(photo.path, photo.blob, { contentType: 'image/jpeg', upsert: false })
    // "Already exists" means an earlier attempt uploaded it.
    if (error && !/already exists|duplicate/i.test(error.message)) throw error
  }

  const { data, error } = await supabase.from(operation.table).insert(operation.row).select().single()
  // 23505: this ID is already saved (the reply was lost last time), so do not add it twice.
  if (error && error.code !== '23505') throw error
  return (data as Row | null) ?? operation.row
}

let running: Promise<number> | null = null

async function runFlush(): Promise<number> {
  let sent = 0
  const tried = new Set<number>()

  while (navigator.onLine) {
    const next = (await pendingOperations()).find((item) => !tried.has(item.seq!))
    if (!next) break
    tried.add(next.seq!)

    try {
      await send(next)
      await withStore('readwrite', (store) => store.delete(next.seq!))
      sent += 1
    } catch (error) {
      if (isNetworkError(error)) break
      // Keep it on the phone so nothing is lost, and remember why it failed.
      const message = String((error as { message?: unknown }).message ?? error)
      console.warn('SITEPULSE could not sync an item:', message)
      await withStore('readwrite', (store) => store.put({ ...next, error: message }))
    }
  }

  await notify()
  return sent
}

/** Uploads everything waiting. Returns how many items were uploaded. */
export function flushOutbox(): Promise<number> {
  running ??= runFlush()
    .catch(() => 0)
    .finally(() => {
      running = null
    })
  return running
}

/** Returns the saved row, or null if it was kept on the phone for later. */
export async function save(operation: Operation): Promise<Row | null> {
  // If older items are waiting, this one must wait behind them (its project may be one).
  if (navigator.onLine && (await pendingOperations()).length === 0) {
    try {
      return await send(operation)
    } catch (error) {
      if (!isNetworkError(error)) throw error
    }
  }

  await withStore('readwrite', (store) => store.add({ ...operation, userId: storedUserId() }))
  await notify()
  if (navigator.onLine) void flushOutbox()
  return null
}

// ---------- keeping the lists correct ----------

export function readList<T>(key: string): T[] {
  try {
    return JSON.parse(localStorage.getItem(`sitepulse.cache.${key}`) ?? '[]') as T[]
  } catch {
    return []
  }
}

/** Adds or replaces one item in the saved copy of a list. */
export function remember<T extends { id: string }>(key: string, item: T) {
  const list = readList<T>(key)
  const exists = list.some((entry) => entry.id === item.id)
  const next = exists ? list.map((entry) => (entry.id === item.id ? item : entry)) : [item, ...list]
  try {
    localStorage.setItem(`sitepulse.cache.${key}`, JSON.stringify(next))
  } catch {
    // Storage full; the item itself is still safe in the outbox.
  }
}

/** Puts not-yet-uploaded work on top of a list loaded from the server. */
export async function withPending<T extends { id: string }>(
  rows: T[],
  table: Table,
  organizationId: string,
  fromRow: (row: Row) => T,
): Promise<T[]> {
  let list = rows
  for (const item of await pendingOperations()) {
    if (item.table !== table) continue
    if (item.kind === 'insert') {
      if (item.row.organization_id === organizationId && !list.some((r) => r.id === item.row.id)) {
        list = [fromRow(item.row), ...list]
      }
    } else {
      list = list.map((r) => (r.id === item.id ? { ...r, ...(item.patch as Partial<T>) } : r))
    }
  }
  return list
}
