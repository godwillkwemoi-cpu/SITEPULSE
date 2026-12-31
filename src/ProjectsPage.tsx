import { useEffect, useState } from 'react'
import { ArrowRight, Bot, Building2, ChevronDown, ChevronRight, ClipboardList, EllipsisVertical, FolderOpen, LayoutGrid, List, MapPin, Plus, Star, Users } from 'lucide-react'
import type { Project } from './lib/projects'
import { getPhotoUrls } from './lib/site-updates'
import { useAssignedCounts } from './lib/use-assigned'
import site from './assets/workspace-site.webp'
import cover1 from './assets/project-1.webp'
import cover2 from './assets/project-2.webp'
import cover3 from './assets/project-3.webp'

const covers = [cover1, cover2, cover3]

type Props = {
  organizationId: string
  workspaceName: string
  onSwitchWorkspace?: () => void
  projects: Project[]
  status: 'loading' | 'ready' | 'error'
  error: string
  taskCounts: Record<string, number>
  // The newest site photo of each project, used as its picture.
  photoPaths: Record<string, string>
  currentId: string | undefined
  onOpen: (project: Project) => void
  onMakeCurrent: (projectId: string) => void
  onAdd?: () => void
  onRetry: () => void
  onAskAi: () => void
}

function coverFor(id: string) {
  let sum = 0
  for (const letter of id) sum += letter.charCodeAt(0)
  return covers[sum % covers.length]
}

function dotColor(status: string) {
  if (status === 'On hold') return { pill: 'bg-amber-100 text-amber-900', dot: 'bg-amber-500' }
  if (status === 'On track' || status === 'Completed') return { pill: 'bg-sky-100 text-sky-900', dot: 'bg-sky-600' }
  return { pill: 'bg-[#e4fbcb] text-[#14350a]', dot: 'bg-[#2f9e00]' }
}

function ProjectCard({ project, photo, compact, props }: { project: Project; photo: string | undefined; compact: boolean; props: Props }) {
  const counts = useAssignedCounts(props.organizationId, project.id)
  const [menu, setMenu] = useState(false)
  const [broken, setBroken] = useState(false)
  const tone = dotColor(project.status)
  const tasks = props.taskCounts[project.id] ?? 0

  return (
    <article className="rounded-3xl border border-slate-200/70 bg-white p-3 shadow-[0_10px_30px_-20px_rgba(4,20,45,0.35)]">
      <div className="flex gap-3">
        {!compact && (
          <button type="button" onClick={() => props.onOpen(project)} aria-label={`Open ${project.name}`} className="shrink-0 self-start">
            <img
              src={photo && !broken ? photo : coverFor(project.id)}
              onError={() => setBroken(true)}
              alt=""
              className="h-28 w-[5.75rem] rounded-2xl object-cover min-[380px]:w-[6.5rem]"
            />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-1">
            <button type="button" onClick={() => props.onOpen(project)} className="min-w-0 flex-1 break-words pt-0.5 text-left text-base font-bold leading-snug">
              {project.name}
            </button>
            <div className="relative">
              <button type="button" aria-label={`Options for ${project.name}`} aria-expanded={menu} onClick={() => setMenu(!menu)} className="flex h-8 w-7 items-center justify-center">
                <EllipsisVertical size={20} />
              </button>
              {menu && (
                <>
                  <button type="button" aria-label="Close options" tabIndex={-1} onClick={() => setMenu(false)} className="fixed inset-0 z-10 cursor-default" />
                  <div className="absolute right-0 top-full z-20 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white text-sm font-semibold shadow-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setMenu(false)
                        props.onMakeCurrent(project.id)
                      }}
                      className="flex w-full items-center gap-2 px-3 py-3 text-left hover:bg-lime-50"
                    >
                      <Star size={16} /> Show on dashboard
                    </button>
                  </div>
                </>
              )}
            </div>
            <button type="button" aria-label={`Open ${project.name}`} onClick={() => props.onOpen(project)} className="flex h-8 w-6 items-center justify-center">
              <ChevronRight size={22} />
            </button>
          </div>
          <p className="flex items-center gap-1.5 text-sm text-[#44557a]">
            <MapPin size={15} className="shrink-0" />
            <span className="truncate">{project.location || 'Location not added'}</span>
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${tone.pill}`}>
              <span className={`h-2 w-2 rounded-full ${tone.dot}`} /> {project.status}
            </span>
            {props.currentId === project.id && <span className="text-[11px] font-semibold text-[#2f7d00]">On dashboard</span>}
          </p>
          <p className="mt-1.5 flex items-end justify-between text-xs text-[#44557a]">
            Overall progress
            <span className="text-sm font-extrabold text-[#04142d]">{project.progress}%</span>
          </p>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[#e2e8f2]">
            <div className="h-full rounded-full bg-[#5fcc00]" style={{ width: `${project.progress}%` }} />
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs text-[#2c3d63]">
        <span className="flex items-center gap-1.5 border-l border-slate-200 pl-2">
          <ClipboardList size={17} /> {tasks} {tasks === 1 ? 'task' : 'tasks'}
        </span>
        <span className="flex items-center gap-1.5 border-l border-slate-200 pl-2">
          <Users size={17} /> {counts?.crew ?? '–'} crew
        </span>
        <button type="button" onClick={() => props.onOpen(project)} className="ml-auto flex min-h-10 shrink-0 items-center gap-2 rounded-full bg-[#e4fbcb] px-3.5 text-[13px] font-bold text-[#04142d]">
          View Details <ArrowRight size={16} />
        </button>
      </div>
    </article>
  )
}

export default function ProjectsPage(props: Props) {
  const [view, setView] = useState<'grid' | 'list'>(() => {
    try {
      return localStorage.getItem('sitepulse.projects-view') === 'list' ? 'list' : 'grid'
    } catch {
      return 'grid'
    }
  })
  const [urls, setUrls] = useState<Record<string, string>>({})
  const pathKey = Object.values(props.photoPaths).join('|')

  useEffect(() => {
    const paths = pathKey ? pathKey.split('|') : []
    if (paths.length === 0) return
    let cancelled = false
    getPhotoUrls(paths, 3600)
      .then((fresh) => {
        if (!cancelled) setUrls(fresh)
      })
      .catch(() => {
        // Offline: the default pictures are shown.
      })
    return () => {
      cancelled = true
    }
  }, [pathKey])

  function choose(next: 'grid' | 'list') {
    setView(next)
    try {
      localStorage.setItem('sitepulse.projects-view', next)
    } catch {
      // The choice still applies for this visit.
    }
  }

  const toggle = (id: 'grid' | 'list', label: string, Icon: typeof List) => (
    <button type="button" aria-label={label} aria-pressed={view === id} onClick={() => choose(id)}
      className={`flex h-10 w-10 items-center justify-center rounded-full min-[360px]:w-11 ${view === id ? 'bg-[#04162e] text-white' : ''}`}>
      <Icon size={20} />
    </button>
  )

  return (
    <main className="mx-auto max-w-5xl px-4 pb-6 pt-3 text-[#04142d] lg:px-8 lg:py-8">
      <section className="relative -mx-4 -mt-3 overflow-hidden px-4 pb-4 pt-3">
        <img src={site} alt="" className="pointer-events-none absolute bottom-0 right-0 w-[60%] max-w-[300px] opacity-40 grayscale [mask-image:linear-gradient(to_right,transparent,black_55%)]" />
        <span aria-hidden="true" className="absolute right-0 top-0 h-9 w-28 bg-[#7ae000] [clip-path:polygon(100%_0,100%_50%,0_100%)]" />
        <div className="relative">
          <button type="button" onClick={props.onSwitchWorkspace} disabled={!props.onSwitchWorkspace}
            className="flex max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white py-2 pl-4 pr-3.5 text-[13px] font-bold shadow-sm lg:hidden">
            <Building2 size={20} className="shrink-0 text-[#2f9e00]" />
            <span className="truncate">{props.workspaceName}</span>
            {props.onSwitchWorkspace && <ChevronDown size={16} className="shrink-0" />}
          </button>
          <p className="mt-4 flex items-center gap-2.5 text-xs font-bold uppercase tracking-wide text-[#44557a]">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#8ce600]" /> <span className="truncate">{props.workspaceName}</span>
          </p>
          <h1 className="mt-1 text-4xl font-extrabold tracking-tight">Projects</h1>
          <p className="mt-2 text-sm text-[#2c3d63]">Manage your workspace projects and track progress.</p>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2 min-[360px]:gap-2.5">
        <span className="flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3.5 text-[13px] font-bold shadow-sm">
          <FolderOpen size={19} /> {props.projects.length} {props.projects.length === 1 ? 'Project' : 'Projects'}
        </span>
        {props.onAdd && (
          <button type="button" onClick={props.onAdd} className="flex min-h-11 items-center gap-2 rounded-2xl bg-[#04162e] px-4 text-[13px] font-bold text-white">
            <Plus size={19} /> Add
          </button>
        )}
        <div className="ml-auto flex rounded-full border border-slate-200 bg-white shadow-sm">
          {toggle('grid', 'Show with pictures', LayoutGrid)}
          {toggle('list', 'Show as a list', List)}
        </div>
      </div>

      {props.status === 'loading' && props.projects.length === 0 ? (
        <p role="status" className="py-10 text-center text-sm text-[#5b6b8c]">Loading your projects…</p>
      ) : props.status === 'error' ? (
        <div className="mt-4 rounded-3xl border border-red-200 bg-white p-5">
          <h2 className="font-bold">Could not load projects</h2>
          <p className="mt-1 break-words text-sm text-red-700">{props.error}</p>
          <button type="button" onClick={props.onRetry} className="mt-3 rounded-full bg-[#04162e] px-5 py-2.5 text-sm font-bold text-white">Try again</button>
        </div>
      ) : props.projects.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
          <FolderOpen size={28} className="mx-auto text-slate-400" />
          <h2 className="mt-3 font-semibold">No projects yet</h2>
          <p className="mt-1 text-sm text-slate-500">Create the first project for this workspace.</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3.5 lg:grid-cols-2">
          {props.projects.map((project) => (
            <ProjectCard key={project.id} project={project} photo={urls[props.photoPaths[project.id]]} compact={view === 'list'} props={props} />
          ))}
        </div>
      )}

      {props.projects.length > 0 && (
        <button type="button" onClick={props.onAskAi} className="mt-3.5 flex w-full items-center gap-3 rounded-3xl border border-[#d8f3bc] bg-[#e9f9d8] p-3.5 text-left lg:hidden">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white">
            <Bot size={28} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">Ask SitePulse AI</span>
            <span className="block text-sm text-[#44557a]">Get instant help with your projects.</span>
          </span>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#c6ef9a]">
            <ArrowRight size={20} />
          </span>
        </button>
      )}
    </main>
  )
}
