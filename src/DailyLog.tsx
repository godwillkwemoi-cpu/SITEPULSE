import { useMemo, useState } from 'react'
import PhotoGrid from './PhotoGrid'
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileText,
  Search,
  ShieldAlert,
} from 'lucide-react'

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
}

const typeStyles: Record<
  string,
  { badge: string; icon: string; Icon: typeof FileText }
> = {
  Progress: {
    badge: 'bg-lime-100 text-lime-800',
    icon: 'bg-lime-100 text-lime-800',
    Icon: CheckCircle2,
  },
  'Delay or issue': {
    badge: 'bg-amber-100 text-amber-800',
    icon: 'bg-amber-100 text-amber-800',
    Icon: AlertTriangle,
  },
  'Safety note': {
    badge: 'bg-red-100 text-red-800',
    icon: 'bg-red-100 text-red-800',
    Icon: ShieldAlert,
  },
}

const fallbackStyle = {
  badge: 'bg-slate-100 text-slate-700',
  icon: 'bg-slate-100 text-slate-700',
  Icon: FileText,
}

function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function dayLabel(key: string): string {
  const [year, month, day] = key.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffDays = Math.round((today.getTime() - date.getTime()) / 86400000)

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  })
}

function timeLabel(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Time unavailable'
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

const selectClass =
  'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100 sm:text-base'

function DailyLog({ updates }: DailyLogProps) {
  const [search, setSearch] = useState('')
  const [selectedType, setSelectedType] = useState('All')
  const [selectedProject, setSelectedProject] = useState('all')

  const updateTypes = [
    'All',
    ...Array.from(new Set(updates.map((update) => update.type))),
  ]

  const projectOptions = useMemo(() => {
    const seen = new Map<string, string>()
    updates.forEach((update) => seen.set(update.projectId, update.projectName))
    return Array.from(seen, ([id, name]) => ({ id, name }))
  }, [updates])

  const filteredUpdates = useMemo(() => {
    const query = search.trim().toLowerCase()

    return updates
      .filter((update) => {
        const matchesType = selectedType === 'All' || update.type === selectedType
        const matchesProject =
          selectedProject === 'all' || update.projectId === selectedProject
        const matchesSearch =
          !query ||
          update.text.toLowerCase().includes(query) ||
          update.type.toLowerCase().includes(query) ||
          update.projectName.toLowerCase().includes(query)

        return matchesType && matchesProject && matchesSearch
      })
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
  }, [updates, search, selectedType, selectedProject])

  const groups = useMemo(() => {
    const map = new Map<string, SiteUpdate[]>()
    filteredUpdates.forEach((update) => {
      const date = new Date(update.createdAt)
      const key = Number.isNaN(date.getTime()) ? 'unknown' : dayKey(date)
      map.set(key, [...(map.get(key) ?? []), update])
    })
    return Array.from(map, ([key, items]) => ({ key, items }))
  }, [filteredUpdates])

  return (
    <main className="mx-auto max-w-4xl px-4 py-5 sm:px-5 sm:py-7 lg:px-8 lg:py-10">
      <section className="mb-6 sm:mb-7">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
          Site records
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">
          Daily log
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">
          Browse and search the updates recorded for your site.
        </p>
      </section>

      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
        <label className="relative block min-w-0">
          <span className="sr-only">Search updates</span>
          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search site updates"
            className="min-h-11 w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100 sm:text-base"
          />
        </label>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block min-w-0">
            <span className="sr-only">Filter by project</span>
            <select
              value={selectedProject}
              onChange={(event) => setSelectedProject(event.target.value)}
              className={selectClass}
            >
              <option value="all">All projects</option>
              {projectOptions.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block min-w-0">
            <span className="sr-only">Filter by update type</span>
            <select
              value={selectedType}
              onChange={(event) => setSelectedType(event.target.value)}
              className={selectClass}
            >
              {updateTypes.map((type) => (
                <option key={type} value={type}>
                  {type === 'All' ? 'All update types' : type}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <div className="mb-3 flex items-center justify-between px-1">
        <p className="text-xs font-medium text-slate-600 sm:text-sm">
          {filteredUpdates.length}{' '}
          {filteredUpdates.length === 1 ? 'update' : 'updates'}
        </p>
      </div>

      {groups.length > 0 ? (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.key}>
              <h2 className="mb-3 px-1 text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                {group.key === 'unknown' ? 'Date unavailable' : dayLabel(group.key)}
              </h2>
              <div className="space-y-3">
                {group.items.map((update) => {
                  const style = typeStyles[update.type] ?? fallbackStyle
                  const Icon = style.Icon

                  return (
                    <article
                      key={update.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${style.icon}`}
                        >
                          <Icon size={19} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                            <span
                              className={`max-w-full break-words rounded-full px-2.5 py-1 text-xs font-semibold ${style.badge}`}
                            >
                              {update.type}
                            </span>
                            <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-600">
                              <Building2 className="shrink-0" size={14} />
                              <span className="break-words">{update.projectName}</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                              <CalendarDays className="shrink-0" size={14} />
                              {timeLabel(update.createdAt)}
                            </span>
                          </div>

                          <p className="mt-3 break-words whitespace-pre-wrap text-[15px] leading-6 text-slate-800">
                            {update.text}
                          </p>
                          <PhotoGrid paths={update.photoPaths ?? []} />
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center sm:px-6 sm:py-12">
          <FileText size={28} className="mx-auto text-slate-400" />
          <h2 className="mt-3 font-semibold text-slate-800">
            {updates.length === 0 ? 'No site updates yet' : 'No matching updates'}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {updates.length === 0
              ? 'Tap the + button to log today’s site activity. It will appear here.'
              : 'Try another search, project or update type.'}
          </p>
        </div>
      )}
    </main>
  )
}

export default DailyLog