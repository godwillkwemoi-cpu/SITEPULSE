import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  MapPin,
  Users,
} from 'lucide-react'

type Project = {
  name: string
  location: string
  progress: number
  status: string
  tasks: number
  crew: number
}

type ProjectTask = {
  title: string
  detail: string
  status: string
}

type ProjectUpdate = {
  id: string
  text: string
  type: string
  createdAt: string
}

type ProjectDetailsProps = {
  project: Project
  tasks: ProjectTask[]
  updates: ProjectUpdate[]
  onBack: () => void
}

function ProjectDetails({
  project,
  tasks,
  updates,
  onBack,
}: ProjectDetailsProps) {
  const completedTasks = tasks.filter(
    (task) => task.status === 'Complete',
  ).length

  return (
    <main className="mx-auto max-w-7xl px-5 py-7 lg:px-8 lg:py-10">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-white hover:text-slate-900"
      >
        <ArrowLeft size={18} />
        Back to projects
      </button>

      <section className="overflow-hidden rounded-3xl bg-[#101a2a] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-lime-300">
              <MapPin size={17} />
              Project details
            </p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {project.name}
            </h1>
            <p className="mt-2 text-slate-300">{project.location}</p>
          </div>

          <span className="w-fit rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold text-lime-200">
            {project.status}
          </span>
        </div>

        <div className="mt-8 max-w-xl">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-slate-300">Overall progress</span>
            <span className="font-bold text-lime-300">
              {project.progress}%
            </span>
          </div>
          <div
            className="h-3 overflow-hidden rounded-full bg-white/15"
            role="progressbar"
            aria-label="Project progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={project.progress}
          >
            <div
              className="h-full rounded-full bg-lime-400"
              style={{
                width: `${Math.min(100, Math.max(0, project.progress))}%`,
              }}
            />
          </div>
        </div>
      </section>

      <section className="mt-5 grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3 text-slate-600">
            <ClipboardList size={19} />
            <span className="text-sm font-medium">Tasks</span>
          </div>
          <p className="mt-3 text-3xl font-bold">{tasks.length}</p>
          <p className="mt-1 text-sm text-slate-500">
            {completedTasks} completed
          </p>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3 text-slate-600">
            <Users size={19} />
            <span className="text-sm font-medium">Crew assigned</span>
          </div>
          <p className="mt-3 text-3xl font-bold">{project.crew}</p>
          <p className="mt-1 text-sm text-slate-500">people</p>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3 text-slate-600">
            <CheckCircle2 size={19} />
            <span className="text-sm font-medium">Progress</span>
          </div>
          <p className="mt-3 text-3xl font-bold">{project.progress}%</p>
          <p className="mt-1 text-sm text-slate-500">sample project figure</p>
        </article>
      </section>

      <section className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                Work plan
              </p>
              <h2 className="mt-1 text-xl font-bold">Project tasks</h2>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-600">
              {tasks.length}
            </span>
          </div>

          {tasks.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {tasks.map((task, index) => (
                <article key={`${task.title}-${index}`} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-slate-900">
                        {task.title}
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {task.detail}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {task.status}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
              No tasks are linked to this project yet.
            </p>
          )}
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
              Site records
            </p>
            <h2 className="mt-1 text-xl font-bold">Project updates</h2>
          </div>

          {updates.length > 0 ? (
            <div className="space-y-3">
              {updates.slice(0, 5).map((update) => (
                <article
                  key={update.id}
                  className="rounded-xl bg-slate-50 p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-lime-100 px-2.5 py-1 text-xs font-semibold text-lime-800">
                      {update.type}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <CalendarDays size={13} />
                      {new Date(update.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {update.text}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
              No updates are linked to this project yet.
            </p>
          )}
        </div>
      </section>

      <p className="mt-5 text-xs leading-5 text-slate-500">
        Prototype screen using sample data stored in this browser. It is not
        connected to Supabase yet.
      </p>
    </main>
  )
}

export default ProjectDetails