import { useEffect, useState } from 'react'
import { Building2, CalendarDays, Check, ChevronDown, CircleCheck, ClipboardList, UserPlus, Users, X } from 'lucide-react'
import siteArt from './assets/launch-site.jpg'
import { cachedMarks, loadMarks, markAttendance, type AttendanceStatus, type Marks } from './lib/attendance'

type Props = {
  organizationId: string
  workspaceName: string
  onSwitchWorkspace?: () => void
  isSynced: boolean
  projects: Array<{ id: string; name: string }>
  projectId: string
  onProjectChange: (projectId: string) => void
  crew: Array<{ id: string; full_name: string; role: string; status: string }>
  today: string
  canEdit: boolean
  canManageCrew: boolean
  onManageCrew: () => void
  syncTick: number
}

function problemText(error: unknown) {
  const { code, message } = (error ?? {}) as { code?: string; message?: string }
  if (code === '42P01' || code === 'PGRST205') return 'Attendance is not set up yet. Run the attendance SQL in Supabase.'
  if (/failed to fetch|load failed|network/i.test(message ?? '')) return 'No connection. Showing what is saved on this phone.'
  return message ? `Could not save: ${message}${code ? ` (${code})` : ''}` : 'Could not save attendance. Please try again.'
}

export default function AttendancePage(props: Props) {
  const { organizationId, projectId, today, canEdit, syncTick } = props
  const [day, setDay] = useState(today)
  const [loaded, setLoaded] = useState<{ key: string; marks: Marks }>({ key: '', marks: {} })
  const [busy, setBusy] = useState<string[]>([])
  const [error, setError] = useState('')

  const key = `${projectId}|${day}`
  // Until the server answers, show what this phone already has.
  const marks = loaded.key === key ? loaded.marks : cachedMarks(projectId, day)
  const crew = props.crew.filter((member) => member.status === 'active' || marks[member.id])

  useEffect(() => {
    if (!projectId) return
    let cancelled = false
    setError('')
    loadMarks(projectId, day)
      .then((next) => {
        if (!cancelled) setLoaded({ key: `${projectId}|${day}`, marks: next })
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(problemText(reason))
      })
    return () => {
      cancelled = true
    }
  }, [projectId, day, syncTick])

  async function mark(ids: string[], status: AttendanceStatus) {
    setError('')
    setBusy((current) => [...current, ...ids])
    // Colour the buttons at once; put them back if the save is refused.
    const before = { ...marks }
    const after = { ...marks }
    for (const id of ids) after[id] = status
    setLoaded({ key, marks: after })
    const saved: string[] = []
    try {
      for (const id of ids) {
        await markAttendance(organizationId, projectId, id, day, status)
        saved.push(id)
      }
    } catch (reason) {
      const restored = { ...after }
      for (const id of ids.filter((item) => !saved.includes(item))) {
        if (before[id]) restored[id] = before[id]
        else delete restored[id]
      }
      setLoaded({ key, marks: restored })
      setError(problemText(reason))
    } finally {
      setBusy((current) => current.filter((id) => !ids.includes(id)))
    }
  }

  const present = crew.filter((member) => marks[member.id] === 'present').length
  const absent = crew.filter((member) => marks[member.id] === 'absent').length
  const unmarked = crew.filter((member) => !marks[member.id])

  const tiles = [
    { label: 'Present', value: present, style: 'bg-[#e9fadb] text-[#1f7a00]' },
    { label: 'Absent', value: absent, style: 'bg-[#fdeaea] text-[#c9151b]' },
    { label: 'Not marked', value: unmarked.length, style: 'bg-[#eef0fa] text-[#44557a]' },
  ]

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
          <Users size={52} strokeWidth={1.6} className="shrink-0" />
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold leading-tight">Attendance</h1>
            <p className="text-[13px] text-slate-200">Tick who came to work today</p>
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
        <label className="mt-2 flex min-h-11 items-center gap-2.5 rounded-full border border-slate-200 pl-3.5 pr-3">
          <CalendarDays size={17} className="shrink-0 text-[#44557a]" />
          <input type="date" aria-label="Date" value={day} max={today} onChange={(event) => setDay(event.target.value || today)} className="min-w-0 flex-1 bg-transparent text-[13px] font-bold outline-none" />
          {day === today && <span className="rounded-full bg-[#e4fbcb] px-2.5 py-1 text-[11px] font-extrabold text-[#1f7a00]">Today</span>}
        </label>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {tiles.map((tile) => (
            <div key={tile.label} className={`flex flex-col items-center rounded-2xl py-3 ${tile.style}`}>
              <span className="text-2xl font-extrabold leading-tight text-[#04142d]">{tile.value}</span>
              <span className="text-[11px] font-bold">{tile.label}</span>
            </div>
          ))}
        </div>
      </section>

      {error && (
        <button type="button" role="alert" onClick={() => setError('')} className="fixed inset-x-3 top-20 z-50 mx-auto max-w-md break-words rounded-2xl border border-red-200 bg-red-50 p-3 text-left text-sm text-red-700 shadow-xl">
          {error} <span className="font-bold">Tap to close.</span>
        </button>
      )}
      {!canEdit && <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-800">View only. Your role in this workspace cannot mark attendance.</p>}

      {props.canManageCrew && crew.length > 0 && (
        <button type="button" onClick={props.onManageCrew} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#04162e] text-sm font-extrabold text-white">
          <UserPlus size={20} /> Add or remove workers
        </button>
      )}

      {props.projects.length === 0 ? (
        <p className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-white p-5 text-sm text-[#44557a]">Create a project first.</p>
      ) : crew.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-white p-5 text-sm text-[#44557a]">
          <p>No crew members yet.</p>
          {props.canManageCrew && (
            <button type="button" onClick={props.onManageCrew} className="mt-3 min-h-11 rounded-full bg-[#8ce600] px-5 font-extrabold text-[#04142d]">Add workers</button>
          )}
        </div>
      ) : (
        <>
          {canEdit && unmarked.length > 0 && (
            <button type="button" disabled={busy.length > 0} onClick={() => void mark(unmarked.map((member) => member.id), 'present')} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#8ce600] text-sm font-extrabold disabled:opacity-60">
              <Check size={20} /> Mark {unmarked.length === crew.length ? 'all' : 'the rest'} present
            </button>
          )}
          <ul className="mt-3 space-y-2.5">
            {crew.map((member) => (
              <li key={member.id} className="flex items-center gap-3 rounded-3xl border border-slate-200/70 bg-white p-3 shadow-[0_10px_30px_-22px_rgba(4,20,45,0.4)]">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#e0f3dc] font-extrabold">
                  {member.full_name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join('')}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[15px] font-extrabold leading-snug">{member.full_name}</p>
                  <p className="truncate text-xs text-[#44557a]">{member.role}</p>
                </div>
                <div role="group" aria-label={`Attendance for ${member.full_name}`} className="flex shrink-0 gap-2">
                  {(['present', 'absent'] as const).map((status) => {
                    const selected = marks[member.id] === status
                    const Icon = status === 'present' ? Check : X
                    return (
                      <button key={status} type="button" aria-pressed={selected} aria-label={`${member.full_name} ${status}`} disabled={!canEdit || busy.includes(member.id)} onClick={() => void mark([member.id], status)} className={`flex h-12 w-12 items-center justify-center rounded-full border-2 ${selected ? (status === 'present' ? 'border-[#6fd400] bg-[#8ce600]' : 'border-[#c9151b] bg-[#c9151b] text-white') : 'border-slate-200 bg-white text-slate-400'}`}>
                        <Icon size={22} strokeWidth={3} />
                      </button>
                    )
                  })}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
