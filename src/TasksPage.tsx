import { ArrowRight, BarChart3, Building2, CalendarDays, ChevronDown, CircleCheck, ClipboardCheck, ClipboardList, Clock3, Plus, TriangleAlert, UserRound } from 'lucide-react'
import siteArt from './assets/launch-site.jpg'

export type TasksFilter = 'all' | 'today' | 'overdue' | 'upcoming' | 'unscheduled'

export type TaskRow = {
  id: string
  title: string
  projectName: string
  status: 'Planned' | 'In progress' | 'Complete'
  scheduledFor: string | null
  assigneeName?: string
}

type Props<T extends TaskRow> = {
  workspaceName: string
  onSwitchWorkspace?: () => void
  isSynced: boolean
  projects: Array<{ id: string; name: string }>
  projectId: string
  onProjectChange: (projectId: string) => void
  tasks: T[]
  today: string
  filter: TasksFilter
  onFilterChange: (filter: TasksFilter) => void
  canEdit: boolean
  error: string
  onAdd: () => void
  onEdit: (task: T) => void
  onAdvance: (task: T) => void
  onViewReport: () => void
}

type Group = 'completed' | 'pending' | 'overdue' | 'upcoming'

const groups = {
  completed: { label: 'Completed', Icon: CircleCheck, tile: 'bg-[#e9fadb] text-[#1f7a00]', badge: 'bg-[#e4fbcb] text-[#1f7a00]', bar: 'bg-[#6fd400]', circle: 'bg-[#e4fbcb] text-[#1f7a00]' },
  pending: { label: 'Pending', Icon: Clock3, tile: 'bg-[#e4f3fd] text-[#0372c4]', badge: 'bg-[#dcf0fd] text-[#0372c4]', bar: 'bg-[#3aa7ee]', circle: 'bg-[#dcf0fd] text-[#0372c4]' },
  overdue: { label: 'Overdue', Icon: TriangleAlert, tile: 'bg-[#fdeaea] text-[#c9151b]', badge: 'bg-[#fddcde] text-[#c9151b]', bar: 'bg-[#f0555a]', circle: 'bg-[#fddcde] text-[#c9151b]' },
  upcoming: { label: 'Upcoming', Icon: CalendarDays, tile: 'bg-[#eeecfb] text-[#4a3fb5]', badge: 'bg-[#eaecf6] text-[#44557a]', bar: 'bg-[#c3c8dc]', circle: 'bg-[#eceef7] text-[#44557a]' },
} as const

function groupOf(task: TaskRow, today: string): Group {
  if (task.status === 'Complete') return 'completed'
  if (task.scheduledFor && task.scheduledFor < today) return 'overdue'
  if (task.scheduledFor && task.scheduledFor > today) return 'upcoming'
  return 'pending'
}

function dateLabel(value: string | null, today: string) {
  if (!value) return 'No date'
  if (value === today) return 'Today'
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function matches(task: TaskRow, filter: TasksFilter, today: string) {
  if (filter === 'today') return task.scheduledFor === today
  if (filter === 'overdue') return groupOf(task, today) === 'overdue'
  if (filter === 'upcoming') return groupOf(task, today) === 'upcoming'
  if (filter === 'unscheduled') return !task.scheduledFor && task.status !== 'Complete'
  return true
}

const filters: Array<{ id: TasksFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'today', label: 'Today' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'unscheduled', label: 'Unscheduled' },
]

export default function TasksPage<T extends TaskRow>(props: Props<T>) {
  const { tasks, today, filter, canEdit } = props
  const shown = tasks.filter((task) => matches(task, filter, today))

  return (
    <main className="relative mx-auto max-w-3xl px-4 pb-24 pt-3 text-[#04142d] lg:px-8 lg:py-8">
      <span aria-hidden="true" className="pointer-events-none fixed bottom-0 right-0 h-56 w-[70%] bg-gradient-to-tl from-[#3f9e00] to-[#a6f23a] opacity-80 [clip-path:ellipse(100%_75%_at_100%_100%)] lg:hidden" />
      <div className="relative">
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
            <ClipboardCheck size={58} strokeWidth={1.6} className="shrink-0" />
            <div className="min-w-0">
              <h1 className="text-3xl font-extrabold leading-tight">Tasks</h1>
              <p className="text-[13px] text-slate-200">Stay on top of your site activities</p>
            </div>
          </div>
        </section>

        <section className="mt-4 rounded-3xl border border-slate-200/70 bg-white p-3 shadow-[0_10px_30px_-20px_rgba(4,20,45,0.35)]">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="flex items-center gap-2.5 text-[15px] font-extrabold">
              <BarChart3 size={24} className="text-[#3f9e00]" /> Task Overview
            </h2>
            <button type="button" onClick={props.onViewReport} className="flex min-h-10 shrink-0 items-center gap-2 rounded-full bg-[#eefbe0] px-4 text-[13px] font-bold">
              View report <ArrowRight size={17} className="text-[#2f7d00]" />
            </button>
          </div>
          {props.projects.length > 1 && (
            <label className="relative mt-2 flex w-full items-center rounded-full border border-slate-200">
              <ClipboardList size={17} className="pointer-events-none absolute left-3.5 text-[#44557a]" />
              <select aria-label="Choose the project" value={props.projectId} onChange={(event) => props.onProjectChange(event.target.value)} className="min-h-10 w-full appearance-none truncate rounded-full bg-transparent pl-10 pr-9 text-[13px] font-bold outline-none">
                {props.projects.map((project) => (
                  <option key={project.id} value={project.id}>{project.name}</option>
                ))}
              </select>
              <ChevronDown size={16} className="pointer-events-none absolute right-3.5" />
            </label>
          )}
          <div className="mt-3 grid grid-cols-4 gap-2">
            {(Object.keys(groups) as Group[]).map((id) => {
              const { label, Icon, tile } = groups[id]
              return (
                <div key={id} className={`flex min-w-0 flex-col items-center rounded-2xl px-0.5 py-3 ${tile}`}>
                  <Icon size={26} />
                  <span className="mt-1 text-2xl font-extrabold leading-tight text-[#04142d]">{tasks.filter((task) => groupOf(task, today) === id).length}</span>
                  <span className="max-w-full truncate text-[11px] font-bold max-[359px]:text-[9px]">{label}</span>
                </div>
              )
            })}
          </div>
        </section>

        <div role="group" aria-label="Filter tasks by planned date" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {filters.map((option) => (
            <button key={option.id} type="button" aria-pressed={filter === option.id} onClick={() => props.onFilterChange(option.id)} className={`min-h-11 shrink-0 rounded-full px-4 text-[13px] font-bold ${filter === option.id ? 'bg-[#163a2c] text-white shadow-md' : 'border border-slate-200 bg-white text-[#2c3c66]'}`}>
              {option.label}
              {option.id !== 'unscheduled' && ` (${tasks.filter((task) => matches(task, option.id, today)).length})`}
            </button>
          ))}
        </div>

        {props.error && <p role="alert" className="mt-3 rounded-2xl bg-red-50 p-3 text-sm text-red-700">{props.error}</p>}

        {shown.length === 0 ? (
          <p className="mt-3 rounded-3xl border border-dashed border-slate-300 bg-white p-5 text-sm text-[#44557a]">
            {tasks.length === 0 ? 'No tasks in this project yet.' : 'No tasks match this filter.'}
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {shown.map((task) => {
              const group = groupOf(task, today)
              const { Icon, badge, bar, circle, label } = groups[group]
              const badgeText = task.status === 'In progress' && group === 'pending' ? 'In progress' : label
              return (
                <li key={task.id} className="relative flex items-center gap-3 overflow-hidden rounded-3xl border border-slate-200/70 bg-white py-3.5 pl-4 pr-3 shadow-[0_10px_30px_-22px_rgba(4,20,45,0.4)]">
                  <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${bar}`} />
                  <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${circle}`}>
                    <Icon size={28} />
                  </span>
                  <button type="button" disabled={!canEdit} onClick={() => props.onEdit(task)} aria-label={canEdit ? `Edit ${task.title}` : undefined} className="min-w-0 flex-1 text-left">
                    <span className={`block break-words text-[15px] font-extrabold leading-snug ${group === 'completed' ? 'text-slate-500' : ''}`}>{task.title}</span>
                    <span className="mt-1 flex items-center gap-2 text-xs text-[#44557a]">
                      <ClipboardList size={14} className="shrink-0" /><span className="truncate">{task.projectName}</span>
                    </span>
                    <span className="mt-1 flex items-center gap-2 text-xs text-[#44557a]">
                      <CalendarDays size={14} className="shrink-0" />{dateLabel(task.scheduledFor, today)}
                    </span>
                    {task.assigneeName && (
                      <span className="mt-1 flex items-center gap-2 text-xs font-bold text-[#04142d]">
                        <UserRound size={14} className="shrink-0" /><span className="truncate">{task.assigneeName}</span>
                      </span>
                    )}
                  </button>
                  <button type="button" disabled={!canEdit} onClick={() => props.onAdvance(task)} aria-label={`${task.title}: ${task.status}. Change status`} className={`min-h-10 shrink-0 self-start rounded-full px-3 text-xs font-extrabold ${badge}`}>
                    {badgeText}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {canEdit && shown.length > 0 && (
          <p className="mt-3 w-fit rounded-full bg-white/90 px-3 py-1 text-[11px] text-[#44557a]">Tap a task to edit it, or its label to change status.</p>
        )}
      </div>

      {canEdit && props.projects.length > 0 && (
        <button type="button" onClick={props.onAdd} className="fixed bottom-24 right-4 z-20 flex h-12 items-center gap-2 rounded-full bg-[#8ce600] px-6 text-sm font-extrabold shadow-xl ring-2 ring-white lg:bottom-40 lg:right-6">
          <Plus size={22} /> Add Task
        </button>
      )}
    </main>
  )
}
