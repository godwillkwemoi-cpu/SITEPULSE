import { useMemo, useState, type ReactNode } from 'react'
import PhotoGrid from './PhotoGrid'
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  Ellipsis,
  FileText,
  FolderOpen,
  History,
  Search,
  Share2,
  ShieldAlert,
  X,
} from 'lucide-react'
import site from './assets/workspace-site.webp'

type SiteUpdate = {
  id: string
  text: string
  type: string
  createdAt: string
  projectId: string
  projectName: string
  photoPaths?: string[]
}

type DailyLogProps = {
  updates: SiteUpdate[]
  workspaceName: string
  onSwitchWorkspace?: () => void
}

const typeStyles: Record<string, { badge: string; Icon: typeof FileText }> = {
  Progress: { badge: 'bg-[#8ce600] text-[#04142d]', Icon: Check },
  'Delay or issue': { badge: 'bg-amber-400 text-[#04142d]', Icon: AlertTriangle },
  'Safety note': { badge: 'bg-red-500 text-white', Icon: ShieldAlert },
}

const fallbackStyle = { badge: 'bg-slate-200 text-slate-700', Icon: FileText }

function timeLabel(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Time unavailable'
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

// Today's updates show the time. Older ones show the date.
function whenLabel(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  if (date.toDateString() === new Date().toDateString()) return timeLabel(value)
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function FilterPill({ label, icon, value, onChange, children }: {
  label: string
  icon: ReactNode
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <label className="relative flex min-w-[9.75rem] flex-auto items-center rounded-full border border-slate-200 bg-white shadow-sm focus-within:border-[#8ce600]">
      <span className="sr-only">{label}</span>
      <span className="pointer-events-none absolute left-3">{icon}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full appearance-none truncate rounded-full bg-transparent pl-9 pr-7 text-[12.5px] font-medium outline-none"
      >
        {children}
      </select>
      <ChevronDown size={17} className="pointer-events-none absolute right-2.5" />
    </label>
  )
}

function DailyLog({ updates, workspaceName, onSwitchWorkspace }: DailyLogProps) {
  const [search, setSearch] = useState('')
  const [selectedType, setSelectedType] = useState('All')
  const [selectedProject, setSelectedProject] = useState('all')
  const [sort, setSort] = useState<'latest' | 'oldest'>('latest')
  const [openId, setOpenId] = useState<string | null>(null)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')

  const updateTypes = ['All', ...Array.from(new Set(updates.map((update) => update.type)))]

  const projectOptions = useMemo(() => {
    const seen = new Map<string, string>()
    updates.forEach((update) => seen.set(update.projectId, update.projectName))
    return Array.from(seen, ([id, name]) => ({ id, name }))
  }, [updates])

  const filteredUpdates = useMemo(() => {
    const query = search.trim().toLowerCase()
    const direction = sort === 'latest' ? -1 : 1

    return updates
      .filter((update) => {
        const matchesType = selectedType === 'All' || update.type === selectedType
        const matchesProject = selectedProject === 'all' || update.projectId === selectedProject
        const matchesSearch =
          !query ||
          update.text.toLowerCase().includes(query) ||
          update.type.toLowerCase().includes(query) ||
          update.projectName.toLowerCase().includes(query)

        return matchesType && matchesProject && matchesSearch
      })
      .sort((a, b) => direction * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()))
  }, [updates, search, selectedType, selectedProject, sort])

  const opened = updates.find((update) => update.id === openId)

  function summary(update: SiteUpdate) {
    return `${update.type} - ${update.projectName} (${whenLabel(update.createdAt)})\n${update.text}`
  }

  async function copy(update: SiteUpdate) {
    setMenuId(null)
    try {
      await navigator.clipboard.writeText(summary(update))
      setNotice('Copied')
    } catch {
      setNotice('Could not copy on this device')
    }
    window.setTimeout(() => setNotice(''), 2500)
  }

  async function share(update: SiteUpdate) {
    setMenuId(null)
    if (!navigator.share) return copy(update)
    try {
      await navigator.share({ text: summary(update) })
    } catch {
      // The person closed the share window.
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 pb-6 pt-3 text-[#04142d] lg:py-8">
      <section className="relative -mx-4 -mt-3 overflow-hidden px-4 pb-4 pt-3">
        <img src={site} alt="" className="pointer-events-none absolute bottom-0 right-0 w-[60%] max-w-[300px] opacity-45 grayscale [mask-image:linear-gradient(to_right,transparent,black_55%)]" />
        <span aria-hidden="true" className="absolute right-0 top-0 h-9 w-28 bg-[#7ae000] [clip-path:polygon(100%_0,100%_50%,0_100%)]" />
        <div className="relative">
          <button
            type="button"
            onClick={onSwitchWorkspace}
            disabled={!onSwitchWorkspace}
            className="flex max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-1.5 pr-3.5 text-[13px] font-bold shadow-sm lg:hidden"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e4fbcb] text-[#2f7d00]">
              <Building2 size={17} />
            </span>
            <span className="truncate">{workspaceName}</span>
            {onSwitchWorkspace && <ChevronDown size={16} className="shrink-0" />}
          </button>
          <p className="mt-4 flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.2em] text-[#44557a]">
            <span className="h-2 w-2 rounded-full bg-[#8ce600]" /> Site records
          </p>
          <h1 className="mt-1 text-4xl font-extrabold tracking-tight">Daily log</h1>
          <p className="mt-2 text-sm text-[#2c3d63]">Browse and search the updates recorded for your site.</p>
        </div>
      </section>

      <label className="relative block">
        <span className="sr-only">Search updates</span>
        <Search size={21} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#44557a]" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search site updates..."
          className="min-h-12 w-full rounded-full border border-slate-200 bg-white pl-12 pr-4 text-[15px] shadow-sm outline-none focus:border-[#8ce600] focus:ring-2 focus:ring-lime-100"
        />
      </label>

      <div className="mt-3 flex flex-wrap gap-2.5">
        <FilterPill label="Filter by project" icon={<FolderOpen size={18} />} value={selectedProject} onChange={setSelectedProject}>
          <option value="all">All projects</option>
          {projectOptions.map((project) => (
            <option key={project.id} value={project.id}>{project.name}</option>
          ))}
        </FilterPill>
        <FilterPill label="Filter by update type" icon={<History size={18} />} value={selectedType} onChange={setSelectedType}>
          {updateTypes.map((type) => (
            <option key={type} value={type}>{type === 'All' ? 'All update types' : type}</option>
          ))}
        </FilterPill>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-[13px] font-bold">
          {filteredUpdates.length} {filteredUpdates.length === 1 ? 'update' : 'updates'}
        </p>
        <label className="flex items-center gap-1.5 text-[13px] font-semibold">
          <CalendarDays size={17} />
          <span>Sort:</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as 'latest' | 'oldest')}
            className="min-h-9 bg-transparent font-semibold outline-none"
          >
            <option value="latest">Latest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </label>
      </div>

      {filteredUpdates.length > 0 ? (
        <div className="mt-2 space-y-3.5">
          {filteredUpdates.map((update) => {
            const { badge, Icon } = typeStyles[update.type] ?? fallbackStyle
            return (
              <article key={update.id} className="rounded-3xl border border-slate-100 bg-white p-4 shadow-[0_10px_30px_-18px_rgba(4,20,45,0.35)]">
                <div className="flex items-center gap-2 text-xs text-[#44557a]">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${badge}`}>
                    <Icon size={18} strokeWidth={3} />
                  </span>
                  <span className="shrink-0 font-bold text-[#04142d]">{update.type}</span>
                  <span className="h-4 w-px shrink-0 bg-slate-200" />
                  <span className="flex min-w-0 flex-1 items-center gap-1">
                    <Building2 size={14} className="shrink-0" />
                    <span className="truncate">{update.projectName}</span>
                  </span>
                  <span className="h-4 w-px shrink-0 bg-slate-200" />
                  <span className="flex shrink-0 items-center gap-1">
                    <CalendarDays size={14} />
                    {whenLabel(update.createdAt)}
                  </span>
                </div>

                <h2 className="mt-2.5 line-clamp-2 break-words text-base font-bold leading-snug">{update.text}</h2>
                <PhotoGrid banner paths={update.photoPaths ?? []} />

                <div className="mt-3 flex items-center justify-between">
                  <button type="button" onClick={() => setOpenId(update.id)} className="flex min-h-10 items-center gap-2 rounded-full bg-[#e4fbcb] px-4 text-[13px] font-bold">
                    View Details <ArrowRight size={16} />
                  </button>
                  <div className="relative">
                    <button type="button" aria-label="More options" aria-expanded={menuId === update.id} onClick={() => setMenuId(menuId === update.id ? null : update.id)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-slate-100">
                      <Ellipsis size={22} />
                    </button>
                    {menuId === update.id && (
                      <>
                        <button type="button" aria-label="Close options" tabIndex={-1} onClick={() => setMenuId(null)} className="fixed inset-0 z-10 cursor-default" />
                        <div className="absolute bottom-full right-0 z-20 mb-1 w-36 overflow-hidden rounded-xl border border-slate-200 bg-white text-sm font-semibold shadow-lg">
                          <button type="button" onClick={() => void share(update)} className="flex w-full items-center gap-2 px-3 py-3 text-left hover:bg-lime-50">
                            <Share2 size={16} /> Share
                          </button>
                          <button type="button" onClick={() => void copy(update)} className="flex w-full items-center gap-2 px-3 py-3 text-left hover:bg-lime-50">
                            <Copy size={16} /> Copy text
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="mt-2 rounded-3xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
          <FileText size={28} className="mx-auto text-slate-400" />
          <h2 className="mt-3 font-semibold">{updates.length === 0 ? 'No site updates yet' : 'No matching updates'}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {updates.length === 0
              ? 'Tap the + button to log today’s site activity. It will appear here.'
              : 'Try another search, project or update type.'}
          </p>
        </div>
      )}

      {opened && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4" onClick={() => setOpenId(null)}>
          <div role="dialog" aria-modal="true" aria-label="Update details" onClick={(event) => event.stopPropagation()} className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-lg font-extrabold">{opened.type}</p>
                <p className="text-sm text-[#44557a]">{opened.projectName}</p>
                <p className="text-sm text-[#44557a]">{new Date(opened.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setOpenId(null)} className="rounded-full p-2 text-slate-500">
                <X size={20} />
              </button>
            </div>
            <p className="mt-4 whitespace-pre-wrap break-words text-[15px] leading-6">{opened.text}</p>
            <PhotoGrid paths={opened.photoPaths ?? []} />
          </div>
        </div>
      )}

      {notice && (
        <p role="status" className="fixed inset-x-0 bottom-28 z-40 mx-auto w-fit rounded-full bg-[#04162e] px-4 py-2 text-sm font-semibold text-white">{notice}</p>
      )}
    </main>
  )
}

export default DailyLog
