import {
  CheckCircle2,
  ClipboardList,
  Clock3,
  Download,
  FileText,
  FolderKanban,
} from 'lucide-react'

type ReportTask = {
  title: string
  status: string
}

type ReportProject = {
  name: string
}

type ReportUpdate = {
  id: string
  text: string
  type: string
  createdAt: string
}

type ReportsProps = {
  tasks: ReportTask[]
  projects: ReportProject[]
  updates: ReportUpdate[]
}

function downloadReport({
  tasks,
  projects,
  updates,
}: ReportsProps) {
  const completed = tasks.filter((task) => task.status === 'Complete').length
  const inProgress = tasks.filter(
    (task) => task.status === 'In progress',
  ).length

  const lines = [
    'SITEPULSE DAILY REPORT',
    `Generated: ${new Date().toLocaleString()}`,
    '',
    `Projects: ${projects.length}`,
    `Tasks: ${tasks.length}`,
    `Completed tasks: ${completed}`,
    `In-progress tasks: ${inProgress}`,
    '',
    'TASKS',
    ...tasks.map((task) => `- [${task.status}] ${task.title}`),
    '',
    'RECENT SITE UPDATES',
    ...(updates.length
      ? updates
          .slice(0, 10)
          .map(
            (update) =>
              `- [${update.type}] ${new Date(update.createdAt).toLocaleString()}: ${update.text}`,
          )
      : ['- No site updates recorded.']),
  ]

  const file = new Blob([lines.join('\n')], {
    type: 'text/plain;charset=utf-8',
  })
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')

  link.href = url
  link.download = `sitepulse-report-${new Date().toISOString().slice(0, 10)}.txt`
  link.click()

  URL.revokeObjectURL(url)
}

function Reports({ tasks, projects, updates }: ReportsProps) {
  const completed = tasks.filter((task) => task.status === 'Complete').length
  const inProgress = tasks.filter(
    (task) => task.status === 'In progress',
  ).length
  const planned = tasks.filter(
    (task) => task.status === 'Planned' || task.status === 'Next',
  ).length

  const completionPercent =
    tasks.length === 0 ? 0 : Math.round((completed / tasks.length) * 100)

  return (
    <main className="mx-auto max-w-7xl px-5 py-7 lg:px-8 lg:py-10">
      <section className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
            Project overview
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Reports
          </h1>
          <p className="mt-2 text-slate-600">
            A quick summary of your current work and site updates.
          </p>
        </div>

        <button
          type="button"
          onClick={() => downloadReport({ tasks, projects, updates })}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#101a2a] px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <Download size={18} />
          Download report
        </button>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <FolderKanban size={20} />
          </div>
          <p className="text-sm text-slate-500">Projects</p>
          <p className="mt-1 text-3xl font-bold">{projects.length}</p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
            <ClipboardList size={20} />
          </div>
          <p className="text-sm text-slate-500">Planned / next tasks</p>
          <p className="mt-1 text-3xl font-bold">{planned}</p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-lime-100 text-lime-800">
            <Clock3 size={20} />
          </div>
          <p className="text-sm text-slate-500">In progress</p>
          <p className="mt-1 text-3xl font-bold">{inProgress}</p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
            <CheckCircle2 size={20} />
          </div>
          <p className="text-sm text-slate-500">Completed</p>
          <p className="mt-1 text-3xl font-bold">{completed}</p>
        </div>
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-100 text-lime-800">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <h2 className="font-bold">Task completion</h2>
              <p className="text-sm text-slate-500">
                {completed} of {tasks.length} tasks complete
              </p>
            </div>
          </div>

          <div className="mt-6 h-3 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-lime-400 transition-all"
              style={{ width: `${completionPercent}%` }}
            />
          </div>

          <p className="mt-3 text-sm font-semibold text-slate-700">
            {completionPercent}% complete
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <FileText size={20} />
            </div>
            <div>
              <h2 className="font-bold">Recent site updates</h2>
              <p className="text-sm text-slate-500">
                {updates.length} update{updates.length === 1 ? '' : 's'} saved in this browser
              </p>
            </div>
          </div>

          {updates.length > 0 ? (
            <div className="space-y-3">
              {updates.slice(0, 5).map((update) => (
                <article
                  key={update.id}
                  className="rounded-xl bg-slate-50 p-4"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-lime-800">
                    {update.type} ·{' '}
                    {new Date(update.createdAt).toLocaleString()}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {update.text}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
              No site updates yet. Add an update from the Today screen to see it here.
            </p>
          )}
        </div>
      </section>
    </main>
  )
}

export default Reports