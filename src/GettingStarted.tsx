import { useEffect, useState } from 'react'
import { Check, ChevronDown, ClipboardList, Plus, Share2 } from 'lucide-react'

type GuideMode = 'checklist' | 'welcome'

type GuideState = {
  mode?: GuideMode
  hidden: boolean
  collapsed: boolean
  reportShared: boolean
}

const defaultState: GuideState = { hidden: false, collapsed: false, reportShared: false }

function storageKey(workspaceId: string, userId: string) {
  return `sitepulse.guide.${workspaceId}.${userId}`
}

function readState(workspaceId: string, userId: string): GuideState {
  try {
    const raw = localStorage.getItem(storageKey(workspaceId, userId))
    if (!raw) return { ...defaultState }
    const parsed = JSON.parse(raw) as Partial<GuideState>
    return {
      mode: parsed.mode === 'checklist' || parsed.mode === 'welcome' ? parsed.mode : undefined,
      hidden: parsed.hidden === true,
      collapsed: parsed.collapsed === true,
      reportShared: parsed.reportShared === true,
    }
  } catch {
    return { ...defaultState }
  }
}

function writeState(workspaceId: string, userId: string, state: GuideState) {
  try {
    localStorage.setItem(storageKey(workspaceId, userId), JSON.stringify(state))
  } catch {
    // Storage unavailable; the guide still works for this session.
  }
}

// Called when a report has really been shared or downloaded.
export function markReportShared(workspaceId: string, userId: string) {
  const current = readState(workspaceId, userId)
  writeState(workspaceId, userId, { ...current, reportShared: true })
}

// Brings the guide back after it was hidden (used from Settings).
export function resetGuide(workspaceId: string, userId: string) {
  const current = readState(workspaceId, userId)
  writeState(workspaceId, userId, { ...current, hidden: false, collapsed: false })
}

type GettingStartedProps = {
  workspaceId: string
  userId: string | null
  role: string
  dataReady: boolean
  hasProject: boolean
  hasTask: boolean
  hasUpdate: boolean
  hasResources: boolean
  refreshKey: number
  onAddProject: () => void
  onAddTask: () => void
  onAddUpdate: () => void
  onOpenResources: () => void
  onOpenReports: () => void
}

type Step = {
  id: string
  title: string
  hint: string
  done: boolean
  action: string
  onClick: () => void
}

function GettingStarted({
  workspaceId,
  userId,
  role,
  dataReady,
  hasProject,
  hasTask,
  hasUpdate,
  hasResources,
  refreshKey,
  onAddProject,
  onAddTask,
  onAddUpdate,
  onOpenResources,
  onOpenReports,
}: GettingStartedProps) {
  const isManager = role === 'owner' || role === 'admin'
  const canAdd = isManager || role === 'engineer'

  const [state, setState] = useState<GuideState>(() =>
    userId ? readState(workspaceId, userId) : { ...defaultState },
  )
  const [settled, setSettled] = useState(false)

  // Re-read when the workspace, the person or an outside action (report shared,
  // "show again" in Settings) changes what is stored.
  useEffect(() => {
    if (userId) setState(readState(workspaceId, userId))
  }, [workspaceId, userId, refreshKey])

  // Give tasks and updates a moment to load before deciding what to show,
  // so the card does not flicker from "nothing done" to "all done".
  useEffect(() => {
    setSettled(false)
    if (!dataReady) return
    const timer = window.setTimeout(() => setSettled(true), 1200)
    return () => window.clearTimeout(timer)
  }, [dataReady, workspaceId])

  // Decide once whether this person gets the checklist (an empty workspace) or
  // the welcome tips (a workspace that is already set up), then remember it.
  useEffect(() => {
    if (!settled || !canAdd || !userId || state.mode) return
    const coreDone = isManager
      ? hasProject && hasTask && hasUpdate && hasResources
      : hasTask && hasUpdate
    const next: GuideState = { ...state, mode: coreDone ? 'welcome' : 'checklist' }
    setState(next)
    writeState(workspaceId, userId, next)
  }, [settled, canAdd, userId, state, isManager, hasProject, hasTask, hasUpdate, hasResources, workspaceId])

  if (!userId || !canAdd || !settled || state.hidden || !state.mode) return null

  function patch(partial: Partial<GuideState>) {
    if (!userId) return
    const next = { ...state, ...partial }
    setState(next)
    writeState(workspaceId, userId, next)
  }

  const shell = 'mb-5 rounded-2xl border border-[#dce4d9] bg-[#fffefb] p-4 shadow-sm sm:p-5'

  if (state.mode === 'welcome') {
    const tips = [
      { icon: Plus, title: 'Log what happens on site', text: 'Tap the green + button to add an update, with photos if you like.' },
      { icon: ClipboardList, title: 'Move tasks along', text: 'Tap a task’s status to go from Planned to In progress to Complete.' },
      { icon: Share2, title: 'Send a daily report', text: 'Open Reports, then Share as PDF to send it straight to WhatsApp.' },
    ]

    return (
      <section aria-label="Welcome" className={shell}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#75806e]">Welcome</p>
            <h2 className="mt-1 text-lg font-bold text-[#172721]">Three things to try</h2>
          </div>
          <button
            type="button"
            onClick={() => patch({ hidden: true })}
            className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-slate-500 hover:bg-slate-100"
          >
            Hide
          </button>
        </div>
        <ul className="mt-3 space-y-3">
          {tips.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lime-100 text-lime-800">
                <Icon size={17} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[#172721]">{title}</span>
                <span className="block text-sm leading-5 text-slate-600">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    )
  }

  const steps: Step[] = [
    ...(isManager
      ? [{ id: 'project', title: 'Create your first project', hint: 'Give it a name and a location.', done: hasProject, action: 'Add project', onClick: onAddProject }]
      : []),
    { id: 'task', title: 'Add a task', hint: 'What needs doing, and on which day.', done: hasTask, action: 'Add task', onClick: onAddTask },
    { id: 'update', title: 'Log a site update', hint: 'Progress, a delay or a safety note, with photos if you like.', done: hasUpdate, action: 'Add update', onClick: onAddUpdate },
    ...(isManager
      ? [{ id: 'resources', title: 'Add your crew and equipment', hint: 'So reports show who and what is on site.', done: hasResources, action: 'Open', onClick: onOpenResources }]
      : []),
    { id: 'report', title: 'Share your first report', hint: 'Reports, then Share as PDF, straight to WhatsApp.', done: state.reportShared, action: 'Open reports', onClick: onOpenReports },
  ]

  const doneCount = steps.filter((step) => step.done).length
  const allDone = doneCount === steps.length
  const needsProject = !hasProject && !isManager

  return (
    <section aria-label="Getting started" className={shell}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#75806e]">Getting started</p>
          <h2 className="mt-1 text-lg font-bold text-[#172721]">
            {allDone ? 'You’re all set' : `${doneCount} of ${steps.length} done`}
          </h2>
        </div>
        <div className="flex shrink-0 items-center">
          {!allDone && (
            <button
              type="button"
              aria-label={state.collapsed ? 'Show the checklist' : 'Collapse the checklist'}
              aria-expanded={!state.collapsed}
              onClick={() => patch({ collapsed: !state.collapsed })}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <ChevronDown size={18} className={state.collapsed ? '' : 'rotate-180'} />
            </button>
          )}
          <button
            type="button"
            onClick={() => patch({ hidden: true })}
            className="min-h-11 rounded-lg px-3 text-sm font-semibold text-slate-500 hover:bg-slate-100"
          >
            Hide
          </button>
        </div>
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-lime-400 transition-all"
          style={{ width: `${(doneCount / steps.length) * 100}%` }}
        />
      </div>

      {allDone ? (
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Everything is set up. Tap Hide whenever you like. You can bring this guide back from Settings.
        </p>
      ) : (
        !state.collapsed && (
          <>
            {needsProject && (
              <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm leading-5 text-amber-900">
                Ask a workspace admin to add a project first. Then you can add tasks and updates.
              </p>
            )}
            <ol className="mt-3 divide-y divide-[#edf0e8]">
              {steps.map((step, index) => {
                const blocked = needsProject && (step.id === 'task' || step.id === 'update')
                return (
                  <li key={step.id} className="flex items-center gap-3 py-3">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                        step.done ? 'bg-lime-400 text-slate-950' : 'border border-slate-300 text-slate-500'
                      }`}
                    >
                      {step.done ? <Check size={16} /> : index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-sm font-semibold ${
                          step.done ? 'text-slate-400 line-through' : 'text-[#172721]'
                        }`}
                      >
                        {step.title}
                      </span>
                      {!step.done && (
                        <span className="block text-xs leading-5 text-slate-500">{step.hint}</span>
                      )}
                    </span>
                    {!step.done && (
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={step.onClick}
                        className="min-h-11 shrink-0 rounded-xl bg-[#101a2a] px-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                      >
                        {step.action}
                      </button>
                    )}
                  </li>
                )
              })}
            </ol>
          </>
        )
      )}
    </section>
  )
}

export default GettingStarted