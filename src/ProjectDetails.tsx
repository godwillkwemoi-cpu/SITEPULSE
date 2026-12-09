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
    <main className="mx-auto max-w-7xl px-4 py-5 sm:px-5 sm:py-7 lg:px-8 lg:py-10">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-white hover:text-slate-900 sm:mb-6"
      >
        <ArrowLeft size={18} />
        Back to projects
      </button>

      <section className="overflow-hidden rounded-3xl bg-[#101a2a] p-5 text-white shadow-lg sm:p-8">
        <div className="flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-start sm:gap-6">
          <div className="min-w-0">
            <p className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-lime-300">
              <MapPin size={17} />
              Project details
            </p>
            <h1 className="break-words text-2xl font-bold leading-tight tracking-tight sm:text-4xl">
              {project.name}
            </h1>
            <p className="mt-2 break-words text-sm leading-6 text-slate-300 sm:text-base">
              {project.location}
            </p>
          </div>

          <span className="w-fit shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-lime-200 sm:text-sm">
            {project.status}
          </span>
        </div>

        <div className="mt-6 w-full max-w-xl sm:mt-8">
          <div className="mb-2 flex items-center justify-between gap-3 text-sm">
            <span className="text-slate-300">Overall progress</span>
            <span className="shrink-0 font-bold text-lime-300">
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

      <section className="mt-4 grid grid-cols-2 gap-3 sm:mt-5 sm:grid-cols-3 sm:gap-4">
        <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex min-w-0 items-center gap-2 text-slate-600 sm:gap-3">
            <ClipboardList className="shrink-0" size={19} />
            <span className="min-w-0 text-xs font-medium leading-4 sm:text-sm">
              Tasks
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold sm:text-3xl">{tasks.length}</p>
          <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm">
            {completedTasks} completed
          </p>
        </article>

        <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex min-w-0 items-center gap-2 text-slate-600 sm:gap-3">
            <Users className="shrink-0" size={19} />
            <span className="min-w-0 text-xs font-medium leading-4 sm:text-sm">
              Crew assigned
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold sm:text-3xl">{project.crew}</p>
          <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm">
            people
          </p>
        </article>

        <article className="col-span-2 min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:col-span-1 sm:p-5">
          <div className="flex min-w-0 items-center gap-2 text-slate-600 sm:gap-3">
            <CheckCircle2 className="shrink-0" size={19} />
            <span className="min-w-0 text-xs font-medium leading-4 sm:text-sm">
              Progress
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold sm:text-3xl">
            {project.progress}%
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm">
            Current project progress
          </p>
        </article>
      </section>

      <section className="mt-5 grid gap-4 lg:mt-6 lg:grid-cols-2 lg:gap-5">
        <div className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                Work plan
              </p>
              <h2 className="mt-1 text-xl font-bold">Project tasks</h2>
            </div>
            <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-600">
              {tasks.length}
            </span>
          </div>

          {tasks.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {tasks.map((task, index) => (
                <article
                  key={`${task.title}-${index}`}
                  className="py-4 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="break-words font-semibold text-slate-900">
                        {task.title}
                      </h3>
                      <p className="mt-1 break-words text-sm leading-6 text-slate-500">
                        {task.detail}
                      </p>
                    </div>
                    <span className="max-w-[42%] shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-center text-xs font-semibold leading-4 text-slate-700">
                      {task.status}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
              No tasks are linked to this project yet.
            </p>
          )}
        </div>

        <div className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7">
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
                  className="rounded-xl bg-slate-50 p-3.5 sm:p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="max-w-full break-words rounded-full bg-lime-100 px-2.5 py-1 text-xs font-semibold text-lime-800">
                      {update.type}
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-1 text-xs leading-5 text-slate-500">
                      <CalendarDays className="shrink-0" size={13} />
                      <span className="break-words">
                        {new Date(update.createdAt).toLocaleString()}
                      </span>
                    </span>
                  </div>
                  <p className="mt-2 break-words text-sm leading-6 text-slate-700">
                    {update.text}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
              No updates are linked to this project yet.
            </p>
          )}
        </div>
      </section>
    </main>
  )
}

export default ProjectDetails
