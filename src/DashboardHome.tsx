import { useEffect, useState } from 'react'
import { ArrowRight, Activity, Bot, CalendarDays, CheckCircle2, ChevronRight, ClipboardCheck, Clock, FileText, HardHat, MapPin, Users } from 'lucide-react'
import { loadCrewAssignments, loadEquipmentAssignments } from './lib/assignments'
import type { Project } from './lib/projects'
import site from './assets/workspace-site.webp'

export type ActivityItem = {
  id: string
  kind: 'update' | 'task'
  title: string
  detail: string
  at: string
}

type Props = {
  organizationId: string
  workspaceName: string
  greeting: string
  firstName: string
  projects: Project[]
  project: Project | undefined
  projectsStatus: 'loading' | 'ready' | 'error'
  projectsError: string
  tasksToday: number
  activity: ActivityItem[]
  lastUpdated: string | undefined
  onChooseProject: (id: string) => void
  onOpenProject: (project: Project) => void
  onOpenProjects: () => void
  onOpenTasks: () => void
  onViewAll: () => void
  onAskAi: () => void
}

function timeAgo(value: string) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000)
  if (!Number.isFinite(minutes)) return ''
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h ago`
  if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / 1440)}d ago`
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function updatedLabel(value: string) {
  const date = new Date(value)
  if (date.toDateString() === new Date().toDateString()) return 'Today'
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

// Counts what is assigned to one project. The last count is kept for offline use.
function useAssignedCounts(organizationId: string, projectId: string | undefined) {
  const key = `sitepulse.cache.assigned.${organizationId}.${projectId ?? ''}`
  const [loaded, setLoaded] = useState<{ key: string; crew: number; equipment: number } | null>(null)

  useEffect(() => {
    if (!projectId) return
    let cancelled = false
    Promise.all([
      loadCrewAssignments(organizationId, projectId),
      loadEquipmentAssignments(organizationId, projectId),
    ])
      .then(([crew, equipment]) => {
        const counts = { crew: crew.length, equipment: equipment.length }
        try {
          localStorage.setItem(key, JSON.stringify(counts))
        } catch {
          // The counts still show for this visit.
        }
        if (!cancelled) setLoaded({ key, ...counts })
      })
      .catch(() => {
        // Offline: the saved counts below are used.
      })
    return () => {
      cancelled = true
    }
  }, [organizationId, projectId, key])

  if (loaded?.key === key) return loaded
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as { crew: number; equipment: number } | null
  } catch {
    return null
  }
}

const card = 'rounded-3xl border border-slate-200/70 bg-white shadow-[0_10px_30px_-20px_rgba(4,20,45,0.35)]'

export default function DashboardHome(props: Props) {
  const { project, projects } = props
  const counts = useAssignedCounts(props.organizationId, project?.id)
  const open = () => (project ? props.onOpenProject(project) : props.onOpenProjects())

  const stats = [
    { label: 'Tasks Today', value: props.tasksToday, Icon: ClipboardCheck, tone: 'bg-[#e4fbcb] text-[#2f9e00]', onClick: props.onOpenTasks },
    { label: 'Crew Assigned', value: counts?.crew ?? '–', Icon: Users, tone: 'bg-[#e7edf7] text-[#0b2444]', onClick: open },
    { label: 'Equipment', value: counts?.equipment ?? '–', Icon: HardHat, tone: 'bg-[#e7edf7] text-[#0b2444]', onClick: open },
  ]

  return (
    <div className="space-y-3.5 text-[#04142d] lg:hidden">
      <section className="relative -mx-4 -mt-5 overflow-hidden px-5 pb-6 pt-7">
        <img src={site} alt="" className="pointer-events-none absolute -bottom-2 right-0 w-[62%] max-w-[300px] opacity-45 grayscale [mask-image:linear-gradient(to_right,transparent,black_55%)]" />
        <span aria-hidden="true" className="absolute right-0 top-0 h-7 w-32 bg-[#7ae000] [clip-path:polygon(100%_0,100%_55%,0_100%)]" />
        <div className="relative">
          <p className="max-w-[60%] truncate text-xs font-semibold text-[#5b6b8c]">{props.workspaceName}</p>
          <p className="mt-1 text-lg text-[#44557a]">{props.greeting}{props.firstName ? ',' : ''}</p>
          <h1 className="max-w-[75%] break-words text-4xl font-extrabold tracking-tight">{props.firstName || 'Welcome'}</h1>
          <p className="mt-1 text-[0.95rem] text-[#44557a]">Keep the momentum going!</p>
        </div>
      </section>

      <section className="relative !-mt-2 overflow-hidden rounded-3xl bg-[#04162e] p-5 text-white shadow-[0_18px_40px_-24px_rgba(4,20,45,0.8)]">
        <img src={site} alt="" className="pointer-events-none absolute right-0 top-0 w-[60%] opacity-35 [mask-image:linear-gradient(to_right,transparent_20%,black_70%)]" />
        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm text-slate-300">
              <MapPin size={20} className="fill-[#8ce600] text-[#04162e]" /> Current Project
            </p>
            {projects.length > 1 && (
              <label className="relative rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold">
                Change
                <select
                  aria-label="Choose the current project"
                  value={project?.id ?? ''}
                  onChange={(event) => props.onChooseProject(event.target.value)}
                  className="absolute inset-0 w-full cursor-pointer text-slate-900 opacity-0"
                >
                  {projects.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {props.projectsStatus === 'loading' && !project ? (
            <p role="status" className="py-8 text-sm text-slate-300">Loading your projects…</p>
          ) : !project ? (
            <>
              <h2 className="mt-3 text-2xl font-bold">{props.projectsStatus === 'error' ? 'Could not load projects' : 'No projects yet'}</h2>
              <p className="mt-1 text-sm text-slate-300">{props.projectsStatus === 'error' ? props.projectsError : 'Create a project to start planning work.'}</p>
              <button type="button" onClick={props.onOpenProjects} className="mt-4 rounded-full bg-[#8ce600] px-5 py-2.5 text-sm font-bold text-[#04142d]">View projects</button>
            </>
          ) : (
            <>
              <div className="mt-2 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words text-2xl font-extrabold leading-tight">{project.name}</h2>
                  <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-300">
                    <MapPin size={15} className="shrink-0" />
                    <span className="truncate">{project.location || 'Location not added'}</span>
                  </p>
                </div>
                <span className="shrink-0 rounded-2xl bg-black/40 px-3 py-1.5 text-lg font-extrabold text-[#8ce600]">{project.progress}%</span>
              </div>
              <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-[#8ce600]" style={{ width: `${project.progress}%` }} />
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200">
                  {project.createdAt && (
                    <span className="flex items-center gap-1.5">
                      <CalendarDays size={15} /> Added: {new Date(project.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5">
                    <Clock size={15} /> {props.lastUpdated ? `Updated: ${updatedLabel(props.lastUpdated)}` : 'No updates yet'}
                  </span>
                </div>
                <button type="button" onClick={open} aria-label={`Open ${project.name}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10">
                  <ChevronRight size={20} />
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      <section className="grid grid-cols-3 gap-2.5">
        {stats.map(({ label, value, Icon, tone, onClick }) => (
          <button key={label} type="button" onClick={onClick} className={`${card} flex flex-col items-center px-1 py-3.5 active:scale-[0.98]`}>
            <span className={`flex h-11 w-11 items-center justify-center rounded-full ${tone}`}>
              <Icon size={23} />
            </span>
            <span className="mt-1.5 text-2xl font-extrabold leading-none">{value}</span>
            <span className="mt-1.5 text-xs text-[#5b6b8c]">{label}</span>
          </button>
        ))}
      </section>

      <section className={`${card} p-4`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Activity size={22} className="text-[#4fc400]" /> Recent Activity
          </h2>
          <button type="button" onClick={props.onViewAll} className="flex min-h-9 items-center gap-1 text-sm font-bold text-[#2f9e00]">
            View All <ArrowRight size={17} />
          </button>
        </div>
        {props.activity.length === 0 ? (
          <p className="py-3 text-sm text-[#5b6b8c]">Nothing yet. New tasks and site updates show here.</p>
        ) : (
          <ul className="mt-1 divide-y divide-slate-100">
            {props.activity.map((item) => {
              const Icon = item.kind === 'task' ? CheckCircle2 : FileText
              return (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#e4fbcb] text-[#2f9e00]">
                    <Icon size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{item.title}</span>
                    <span className="block truncate text-sm text-[#5b6b8c]">{item.detail}</span>
                  </span>
                  <span className="shrink-0 text-xs text-[#5b6b8c]">{timeAgo(item.at)}</span>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {project && (
        <button type="button" onClick={props.onAskAi} className="flex w-full items-center gap-3 rounded-3xl border border-[#d8f3bc] bg-[#e9f9d8] p-4 text-left active:scale-[0.99]">
          <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-white text-[#04162e]">
            <Bot size={30} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">Ask SitePulse AI</span>
            <span className="block text-sm text-[#44557a]">Get instant help with your site &amp; projects.</span>
          </span>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#8ce600]">
            <ChevronRight size={22} />
          </span>
        </button>
      )}
    </div>
  )
}
