import { useEffect, useState, type FormEvent } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Building2, ChevronDown, CircleCheck, ClipboardList, Package, Trash2, TriangleAlert, X } from 'lucide-react'
import siteArt from './assets/launch-site.jpg'
import PhotoGrid from './PhotoGrid'
import PhotoPicker from './PhotoPicker'
import { compressImage } from './lib/site-updates'
import { addMaterial, cachedMaterials, deleteMaterial, isLow, loadMaterials, stockKey, stockOf, type MaterialEntry, type MaterialKind } from './lib/materials'

type Props = {
  organizationId: string
  workspaceName: string
  onSwitchWorkspace?: () => void
  isSynced: boolean
  projects: Array<{ id: string; name: string }>
  projectId: string
  onProjectChange: (projectId: string) => void
  today: string
  canEdit: boolean
  syncTick: number
}

const units = ['bags', 'tonnes', 'lorries', 'pieces', 'litres', 'kg', 'metres']
// Common site materials and the unit each one is usually counted in.
const usualUnit: Record<string, string> = { Cement: 'bags', Sand: 'lorries', Ballast: 'lorries', 'Steel bars': 'pieces', Blocks: 'pieces', Timber: 'pieces', Diesel: 'litres', Nails: 'kg' }
const common = Object.keys(usualUnit)
const field = 'mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base outline-none focus:border-[#6fd400]'

function problemText(error: unknown) {
  const { code, message } = (error ?? {}) as { code?: string; message?: string }
  if (code === '42P01' || code === 'PGRST205') return 'Materials is not set up yet. Run the materials SQL in Supabase.'
  if (/failed to fetch|load failed|network/i.test(message ?? '')) return 'No connection. Showing what is saved on this phone.'
  return message || 'Something went wrong. Please try again.'
}

const dayText = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

export default function MaterialsPage(props: Props) {
  const { organizationId, projectId, today, canEdit, syncTick } = props
  const [loaded, setLoaded] = useState<{ key: string; list: MaterialEntry[] }>({ key: '', list: [] })
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')
  const [form, setForm] = useState<MaterialKind | null>(null)
  const [showAll, setShowAll] = useState(false)

  const list = loaded.key === organizationId ? loaded.list : cachedMaterials(organizationId)
  const entries = list
    .filter((entry) => entry.project_id === projectId)
    .sort((a, b) => b.day.localeCompare(a.day) || Date.parse(b.created_at) - Date.parse(a.created_at))
  const stock = stockOf(entries)
  const low = stock.filter(isLow).length

  useEffect(() => {
    let cancelled = false
    loadMaterials(organizationId)
      .then((next) => {
        if (!cancelled) setLoaded({ key: organizationId, list: next })
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(problemText(reason))
      })
    return () => {
      cancelled = true
    }
  }, [organizationId, syncTick, version])

  async function remove(entry: MaterialEntry) {
    if (!window.confirm(`Delete this record?\n${entry.kind === 'used' ? 'Used' : 'Received'}: ${entry.quantity} ${entry.unit} of ${entry.material}`)) return
    setError('')
    try {
      if (entry.pending || !navigator.onLine) throw new Error('You can delete a record when you are online and it has uploaded.')
      await deleteMaterial(entry)
      setLoaded({ key: organizationId, list: list.filter((item) => item.id !== entry.id) })
    } catch (reason) {
      setError(problemText(reason))
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pb-6 pt-3 text-[#04142d] lg:px-8 lg:py-8">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={props.onSwitchWorkspace} disabled={!props.onSwitchWorkspace} className="flex min-h-11 min-w-0 items-center gap-2 rounded-full border border-slate-200 bg-white pl-4 pr-3.5 text-[13px] font-bold shadow-sm">
          <Building2 size={20} className="shrink-0 text-[#2f7d00]" />
          <span className="truncate">{props.workspaceName}</span>
          {props.onSwitchWorkspace && <ChevronDown size={16} className="shrink-0" />}
        </button>
        {props.isSynced && (
          <p className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-[#e4fbcb] px-4 text-[13px] font-bold text-[#1f7a00]">
            <CircleCheck size={19} /> Synced
          </p>
        )}
      </div>

      <section className="relative mt-3 overflow-hidden rounded-3xl bg-[#04162e] text-white shadow-[0_18px_40px_-22px_rgba(4,20,45,0.8)]">
        <img src={siteArt} alt="" className="pointer-events-none absolute inset-y-0 right-0 h-full w-[55%] object-cover [mask-image:linear-gradient(to_right,transparent,black_60%)]" />
        <span aria-hidden="true" className="absolute bottom-0 right-0 h-8 w-44 bg-[#8ce600] [clip-path:polygon(100%_0,100%_100%,0_100%)]" />
        <div className="relative flex items-center gap-4 px-5 py-6">
          <Package size={52} strokeWidth={1.6} className="shrink-0" />
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold leading-tight">Materials</h1>
            <p className="text-[13px] text-slate-200">What came in, what is used, what is left</p>
          </div>
        </div>
      </section>

      <section className="mt-4 rounded-3xl border border-slate-200/70 bg-white p-3 shadow-[0_10px_30px_-20px_rgba(4,20,45,0.35)]">
        <label className="relative flex items-center rounded-full border border-slate-200">
          <ClipboardList size={17} className="pointer-events-none absolute left-3.5 text-[#44557a]" />
          <select aria-label="Project" value={projectId} onChange={(event) => props.onProjectChange(event.target.value)} className="min-h-11 w-full appearance-none truncate rounded-full bg-transparent pl-10 pr-9 text-[13px] font-bold outline-none">
            {props.projects.length === 0 && <option value="">No projects yet</option>}
            {props.projects.map((project) => (
              <option key={project.id} value={project.id}>{project.name}</option>
            ))}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3.5" />
        </label>
        {canEdit && projectId && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setForm('received')} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#8ce600] text-sm font-extrabold">
              <ArrowDownToLine size={19} /> Received
            </button>
            <button type="button" disabled={!stock.some((item) => item.left > 0)} onClick={() => setForm('used')} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#04162e] text-sm font-extrabold text-white disabled:opacity-40">
              <ArrowUpFromLine size={19} /> Used
            </button>
          </div>
        )}
      </section>

      {error && (
        <button type="button" role="alert" onClick={() => setError('')} className="fixed inset-x-3 top-20 z-[60] mx-auto max-w-md break-words rounded-2xl border border-red-200 bg-red-50 p-3 text-left text-sm text-red-700 shadow-xl">
          {error} <span className="font-bold">Tap to close.</span>
        </button>
      )}
      {!canEdit && <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-800">View only. Your role in this workspace cannot record materials.</p>}

      {low > 0 && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-[#fdeaea] p-3 text-sm font-bold text-[#c9151b]">
          <TriangleAlert size={19} className="shrink-0" /> {low} {low === 1 ? 'material is' : 'materials are'} running low
        </p>
      )}

      {props.projects.length === 0 ? (
        <p className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-white p-5 text-sm text-[#44557a]">Create a project first.</p>
      ) : entries.length === 0 ? (
        <p className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-white p-5 text-sm text-[#44557a]">Nothing recorded yet. When a delivery arrives, tap Received.</p>
      ) : (
        <>
          <h2 className="mt-5 text-base font-extrabold">In store now</h2>
          <ul className="mt-2 grid grid-cols-2 gap-2.5">
            {stock.map((item) => (
              <li key={item.key} className={`min-w-0 rounded-3xl border bg-white p-3.5 ${isLow(item) ? 'border-red-300' : 'border-slate-200/70'}`}>
                <p className="break-words text-sm font-extrabold">{item.material}</p>
                <p className={`mt-1 break-words text-2xl font-extrabold leading-tight ${isLow(item) ? 'text-[#c9151b]' : ''}`}>
                  {item.left.toLocaleString()} <span className="text-xs font-bold text-[#44557a]">{item.unit} left</span>
                </p>
                <p className="mt-1 text-[11px] text-[#44557a]">In {item.received.toLocaleString()} · Used {item.used.toLocaleString()}</p>
                {isLow(item) && <span className="mt-2 inline-block rounded-full bg-[#fdeaea] px-2 py-0.5 text-[11px] font-extrabold text-[#c9151b]">{item.left <= 0 ? 'Finished' : 'Running low'}</span>}
              </li>
            ))}
          </ul>

          <h2 className="mt-5 text-base font-extrabold">History</h2>
          <ul className="mt-2 space-y-2.5">
            {(showAll ? entries : entries.slice(0, 10)).map((entry) => (
              <li key={entry.id} className="rounded-3xl border border-slate-200/70 bg-white p-3">
                <div className="flex items-center gap-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${entry.kind === 'received' ? 'bg-[#e4fbcb] text-[#1f7a00]' : 'bg-[#eef0fa] text-[#44557a]'}`}>
                    {entry.kind === 'received' ? <ArrowDownToLine size={19} /> : <ArrowUpFromLine size={19} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-extrabold">{entry.kind === 'received' ? '+' : '−'}{Number(entry.quantity).toLocaleString()} {entry.unit} {entry.material}</p>
                    <p className="break-words text-xs text-[#44557a]">{dayText(entry.day)}{entry.note ? ` · ${entry.note}` : ''}{entry.pending ? ' · waiting to upload' : ''}</p>
                  </div>
                  {canEdit && (
                    <button type="button" aria-label={`Delete ${entry.material} record`} onClick={() => void remove(entry)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400">
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
                {entry.photo_path && !entry.pending && <PhotoGrid paths={[entry.photo_path]} />}
              </li>
            ))}
          </ul>
          {!showAll && entries.length > 10 && (
            <button type="button" onClick={() => setShowAll(true)} className="mt-3 min-h-11 w-full rounded-full border border-slate-200 bg-white text-sm font-bold">Show all {entries.length}</button>
          )}
        </>
      )}

      {form && (
        <MaterialForm
          kind={form}
          organizationId={organizationId}
          projectId={projectId}
          today={today}
          stock={stock}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null)
            setError('')
            setLoaded({ key: organizationId, list: cachedMaterials(organizationId) })
            setVersion((value) => value + 1)
          }}
        />
      )}
    </main>
  )
}

function MaterialForm({ kind, organizationId, projectId, today, stock, onClose, onSaved }: {
  kind: MaterialKind
  organizationId: string
  projectId: string
  today: string
  stock: ReturnType<typeof stockOf>
  onClose: () => void
  onSaved: () => void
}) {
  const inStore = stock.filter((item) => item.left > 0)
  const [choice, setChoice] = useState(inStore[0]?.key ?? '')
  const [material, setMaterial] = useState('')
  const [unit, setUnit] = useState('bags')
  const [quantity, setQuantity] = useState('')
  const [lowAt, setLowAt] = useState('')
  const [note, setNote] = useState('')
  const [day, setDay] = useState(today)
  const [photos, setPhotos] = useState<File[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const picked = inStore.find((item) => item.key === choice)
  const received = kind === 'received'

  function typeName(value: string) {
    setMaterial(value)
    const known = stock.find((item) => item.material.toLowerCase() === value.trim().toLowerCase())
    const usual = common.find((name) => name.toLowerCase() === value.trim().toLowerCase())
    if (known) setUnit(known.unit)
    else if (usual) setUnit(usualUnit[usual])
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    const amount = Math.round(Number(quantity) * 100) / 100
    // Use the spelling already saved, so "cement" and "Cement" stay one item.
    const known = received ? stock.find((item) => stockKey(item.material, item.unit) === stockKey(material, unit)) : picked
    const name = known?.material ?? material.trim()
    if (!name) return setError('Write the material name.')
    if (!(amount > 0)) return setError('Write how much, more than 0.')
    if (!received && picked && amount > picked.left) return setError(`Only ${picked.left} ${picked.unit} left. If more arrived, record it as Received first.`)
    setSaving(true)
    try {
      const photo = photos[0] ? await compressImage(photos[0]) : undefined
      await addMaterial(
        {
          organization_id: organizationId,
          project_id: projectId,
          material: name,
          unit: known?.unit ?? unit,
          kind,
          quantity: amount,
          note: note.trim() || null,
          low_at: received && lowAt !== '' ? Number(lowAt) : null,
          day,
        },
        photo,
      )
      onSaved()
    } catch (reason) {
      setError(problemText(reason))
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#04142d]/50 p-3 sm:items-center">
      <form onSubmit={submit} noValidate role="dialog" aria-modal="true" aria-label={received ? 'Materials received' : 'Materials used'} className="max-h-full w-full max-w-md space-y-3 overflow-y-auto rounded-3xl bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">{received ? 'Materials received' : 'Materials used'}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full text-slate-500"><X size={22} /></button>
        </div>

        {received ? (
          <label className="block text-sm font-semibold">
            Material
            <input list="material-names" value={material} maxLength={60} onChange={(event) => typeName(event.target.value)} placeholder="e.g. Cement" className={field} />
            <datalist id="material-names">
              {[...new Set([...stock.map((item) => item.material), ...common])].map((name) => <option key={name} value={name} />)}
            </datalist>
          </label>
        ) : (
          <label className="block text-sm font-semibold">
            Material
            <select value={choice} onChange={(event) => setChoice(event.target.value)} className={field}>
              {inStore.map((item) => <option key={item.key} value={item.key}>{item.material} ({item.left} {item.unit} left)</option>)}
            </select>
          </label>
        )}

        <div className="grid grid-cols-2 gap-2">
          <label className="block min-w-0 text-sm font-semibold">
            How much
            <input type="number" inputMode="decimal" min="0" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="0" className={field} />
          </label>
          <label className="block min-w-0 text-sm font-semibold">
            Unit
            {received ? (
              <select value={unit} onChange={(event) => setUnit(event.target.value)} className={field}>
                {units.map((name) => <option key={name}>{name}</option>)}
              </select>
            ) : (
              <input readOnly value={picked?.unit ?? ''} className={`${field} bg-slate-50`} />
            )}
          </label>
        </div>

        <label className="block text-sm font-semibold">
          {received ? 'Supplier' : 'Used for'} <span className="font-normal text-slate-500">(optional)</span>
          <input value={note} maxLength={200} onChange={(event) => setNote(event.target.value)} className={field} />
        </label>
        <label className="block text-sm font-semibold">
          Date
          <input type="date" value={day} max={today} onChange={(event) => setDay(event.target.value || today)} className={field} />
        </label>
        {received && (
          <>
            <label className="block text-sm font-semibold">
              Warn me when left is <span className="font-normal text-slate-500">(optional)</span>
              <input type="number" inputMode="decimal" min="0" step="any" value={lowAt} onChange={(event) => setLowAt(event.target.value)} placeholder="e.g. 10" className={field} />
            </label>
            <div>
              <p className="mb-1 text-xs text-slate-500">Take a photo of the delivery note.</p>
              <PhotoPicker photos={photos} onChange={setPhotos} max={1} disabled={saving} />
            </div>
          </>
        )}

        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={saving} className="min-h-12 w-full rounded-full bg-[#8ce600] text-sm font-extrabold disabled:opacity-60">{saving ? 'Saving…' : 'Save'}</button>
      </form>
    </div>
  )
}
