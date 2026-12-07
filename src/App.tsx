import { useEffect, useState, type FormEvent } from 'react'
import AuthScreen from './AuthScreen'
import DailyLog from './DailyLog'
import ProjectDetails from './ProjectDetails'
import Reports from './Reports'
import { supabase } from './lib/supabase'
import {
  Bell,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CloudSun,
  FileText,
  FolderOpen,
  Layers,
  LogOut,
  MapPin,
  MoreHorizontal,
  Plus,
  Shovel,
  TriangleAlert,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'

type TaskStatus = 'Planned' | 'In progress' | 'Complete' | 'Next' | 'Crew ready'
type TaskIconName = 'shovel' | 'layers' | 'check' | 'clipboard'
type Page =
  | 'today'
  | 'projects'
  | 'reports'
  | 'daily-log'
  | 'project-details'
  | 'account'

type AuthStatus = 'checking' | 'signed-out' | 'signed-in'
type WorkspaceStatus = 'checking' | 'setup' | 'choose' | 'ready' | 'error'

type Workspace = {
  id: string
  name: string
  role: string
}

type Task = {
  title: string
  detail: string
  status: TaskStatus
  icon: TaskIconName
  projectId: string
  projectName: string
}

type Project = {
  id: string
  name: string
  location: string
  progress: number
  status: string
  statusColor: string
  tasks: number
  crew: number
}

type SiteUpdate = {
  id: string
  text: string
  type: string
  createdAt: string
  projectId: string
  projectName: string
}

function legacyProjectId(name: string) {
  return `legacy-${name.trim().toLowerCase().replace(/\s+/g, '-')}`
}

function createId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

const defaultProjectName = 'Riverbank Road Upgrade'
const defaultProjectId = legacyProjectId(defaultProjectName)

const taskIcons: Record<TaskIconName, LucideIcon> = {
  shovel: Shovel,
  layers: Layers,
  check: Check,
  clipboard: ClipboardList,
}

const initialTasks: Task[] = [
  {
    title: 'Excavate drainage trench',
    detail: 'Section B · Chainage 1+200–1+400',
    status: 'In progress',
    icon: 'shovel',
    projectId: defaultProjectId,
    projectName: defaultProjectName,
  },
  {
    title: 'Place bedding sand',
    detail: 'Compacted bedding · 100mm',
    status: 'Next',
    icon: 'layers',
    projectId: defaultProjectId,
    projectName: defaultProjectName,
  },
  {
    title: 'Install 600mm culvert',
    detail: 'Culvert alignment · Grid C3',
    status: 'Crew ready',
    icon: 'check',
    projectId: defaultProjectId,
    projectName: defaultProjectName,
  },
  {
    title: 'Inspect traffic control',
    detail: 'East approach · Before 10:00',
    status: 'Planned',
    icon: 'clipboard',
    projectId: defaultProjectId,
    projectName: defaultProjectName,
  },
]

const initialProjects: Project[] = [
  {
    id: defaultProjectId,
    name: defaultProjectName,
    location: 'Section B · Chainage 1+200',
    progress: 62,
    status: 'Active',
    statusColor: 'bg-lime-100 text-lime-800',
    tasks: 4,
    crew: 8,
  },
  {
    id: legacyProjectId('Northside Stormwater Works'),
    name: 'Northside Stormwater Works',
    location: 'North District · Zone 3',
    progress: 38,
    status: 'Active',
    statusColor: 'bg-lime-100 text-lime-800',
    tasks: 6,
    crew: 5,
  },
  {
    id: legacyProjectId('Hillcrest Access Road'),
    name: 'Hillcrest Access Road',
    location: 'Hillcrest · Phase 1',
    progress: 84,
    status: 'On track',
    statusColor: 'bg-sky-100 text-sky-800',
    tasks: 2,
    crew: 6,
  },
]

function readProjects(): Project[] {
  try {
    const saved = localStorage.getItem('sitepulse.projects')
    if (!saved) return initialProjects

    const parsed = JSON.parse(saved) as Array<Partial<Project>>

    return parsed.map((project) => {
      const name = project.name ?? 'Untitled project'

      return {
        id: project.id ?? legacyProjectId(name),
        name,
        location: project.location ?? '',
        progress: project.progress ?? 0,
        status: project.status ?? 'Active',
        statusColor: project.statusColor ?? 'bg-lime-100 text-lime-800',
        tasks: project.tasks ?? 0,
        crew: project.crew ?? 0,
      }
    })
  } catch {
    return initialProjects
  }
}

function readTasks(): Task[] {
  try {
    const saved = localStorage.getItem('sitepulse.tasks')
    if (!saved) return initialTasks

    const parsed = JSON.parse(saved) as Array<Partial<Task>>

    return parsed.map((task) => {
      const projectName = task.projectName ?? defaultProjectName

      return {
        title: task.title ?? 'Untitled task',
        detail: task.detail ?? '',
        status: task.status ?? 'Planned',
        icon:
          task.icon === 'shovel' ||
          task.icon === 'layers' ||
          task.icon === 'check' ||
          task.icon === 'clipboard'
            ? task.icon
            : 'clipboard',
        projectId: task.projectId ?? legacyProjectId(projectName),
        projectName,
      }
    })
  } catch {
    return initialTasks
  }
}

function readUpdates(): SiteUpdate[] {
  try {
    const saved = localStorage.getItem('sitepulse.updates')

    if (saved) {
      const parsed = JSON.parse(saved) as Array<Partial<SiteUpdate>>

      return parsed
        .filter((update) => Boolean(update.text))
        .map((update, index) => {
          const projectName = update.projectName ?? defaultProjectName

          return {
            id: update.id ?? `saved-${index}-${Date.now()}`,
            text: update.text ?? '',
            type: update.type ?? 'Progress',
            createdAt: update.createdAt ?? new Date().toISOString(),
            projectId: update.projectId ?? legacyProjectId(projectName),
            projectName,
          }
        })
    }

    const oldSaved = localStorage.getItem('sitepulse.latestUpdate')

    if (oldSaved) {
      const oldUpdate = JSON.parse(oldSaved) as {
        text?: string
        type?: string
      }

      if (oldUpdate.text) {
        return [
          {
            id: `migrated-${Date.now()}`,
            text: oldUpdate.text,
            type: oldUpdate.type ?? 'Progress',
            createdAt: new Date().toISOString(),
            projectId: defaultProjectId,
            projectName: defaultProjectName,
          },
        ]
      }
    }
  } catch {
    return []
  }

  return []
}

function readSavedCount(key: string, fallback: number): number {
  try {
    const saved = localStorage.getItem(key)
    if (saved === null) return fallback

    const count = Number(saved)
    return Number.isInteger(count) && count >= 0 ? count : fallback
  } catch {
    return fallback
  }
}

function taskStatusStyle(status: TaskStatus) {
  if (status === 'Complete') return 'bg-emerald-100 text-emerald-800'
  if (status === 'In progress') return 'bg-lime-100 text-lime-800'
  if (status === 'Planned') return 'bg-sky-100 text-sky-800'
  return 'bg-stone-100 text-stone-700'
}

type WorkspaceSetupProps = {
  onCreated: () => void
}

function WorkspaceSetup({ onCreated }: WorkspaceSetupProps) {
  const [name, setName] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')

    const workspaceName = name.trim()

    if (workspaceName.length < 2) {
      setErrorMessage('Enter a workspace name with at least 2 characters.')
      return
    }

    setIsSubmitting(true)

    try {
      const { error } = await supabase.rpc('create_organization', {
        p_name: workspaceName,
      })

      if (error) throw error

      onCreated()
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Could not create the workspace. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f4f0] px-5 py-10">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-100 text-lime-800">
          <Building2 size={24} />
        </div>

        <h1 className="text-2xl font-bold text-slate-900">
          Create your workspace
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Give your company or project team a name. Your account will become
          the workspace owner.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-slate-700">
            Workspace name
            <input
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Kijani Civil Works"
              className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
            />
          </label>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm leading-5 text-red-700"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Creating workspace…' : 'Create workspace'}
          </button>
        </form>
      </section>
    </main>
  )
}

type WorkspaceChooserProps = {
  workspaces: Workspace[]
  onChoose: (workspace: Workspace) => void
}

function WorkspaceChooser({
  workspaces,
  onChoose,
}: WorkspaceChooserProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f4f0] px-5 py-10">
      <section className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-100 text-lime-800">
          <Building2 size={24} />
        </div>

        <h1 className="text-2xl font-bold text-slate-900">
          Choose a workspace
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Select the team workspace you want to open.
        </p>

        <div className="mt-6 space-y-3">
          {workspaces.map((workspace) => (
            <button
              key={workspace.id}
              type="button"
              onClick={() => onChoose(workspace)}
              className="flex w-full items-center justify-between rounded-2xl border border-slate-200 p-4 text-left transition hover:border-lime-400 hover:bg-lime-50"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#101a2a] text-lime-300">
                  <Building2 size={19} />
                </span>
                <span>
                  <span className="block font-bold text-slate-900">
                    {workspace.name}
                  </span>
                  <span className="mt-1 block text-xs capitalize text-slate-500">
                    {workspace.role}
                  </span>
                </span>
              </span>
              <ChevronRight size={19} className="text-slate-400" />
            </button>
          ))}
        </div>
      </section>
    </main>
  )
}

function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>('checking')
  const [accountEmail, setAccountEmail] = useState('')
  const [activePage, setActivePage] = useState<Page>('today')
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)

  const [workspaceStatus, setWorkspaceStatus] =
    useState<WorkspaceStatus>('checking')
  const [workspaceError, setWorkspaceError] = useState('')
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [selectedWorkspace, setSelectedWorkspace] = useState<Workspace | null>(
    null,
  )
  const [workspaceReloadKey, setWorkspaceReloadKey] = useState(0)

  const [projects, setProjects] = useState<Project[]>(readProjects)
  const [tasks, setTasks] = useState<Task[]>(readTasks)
  const [updates, setUpdates] = useState<SiteUpdate[]>(readUpdates)

  const [isTaskOpen, setIsTaskOpen] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDetail, setTaskDetail] = useState('')
  const [taskProjectId, setTaskProjectId] = useState(defaultProjectId)

  const [isProjectOpen, setIsProjectOpen] = useState(false)
  const [projectName, setProjectName] = useState('')
  const [projectLocation, setProjectLocation] = useState('')

  const [isUpdateOpen, setIsUpdateOpen] = useState(false)
  const [updateText, setUpdateText] = useState('')
  const [updateType, setUpdateType] = useState('Progress')
  const [updateProjectId, setUpdateProjectId] = useState(defaultProjectId)

  const [isIssueOpen, setIsIssueOpen] = useState(false)
  const [issueResolved, setIssueResolved] = useState(
    () => localStorage.getItem('sitepulse.issueResolved') === 'true',
  )

  const [crewCount, setCrewCount] = useState(() =>
    readSavedCount('sitepulse.crewCount', 8),
  )
  const [machineCount, setMachineCount] = useState(() =>
    readSavedCount('sitepulse.machineCount', 2),
  )
  const [isResourcesOpen, setIsResourcesOpen] = useState(false)
  const [crewDraft, setCrewDraft] = useState('8')
  const [machineDraft, setMachineDraft] = useState('2')

  const [isSigningOut, setIsSigningOut] = useState(false)
  const [accountError, setAccountError] = useState('')

  useEffect(() => {
    let mounted = true

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession()

      if (!mounted) return

      if (error) {
        setAuthStatus('signed-out')
        return
      }

      const session = data.session
      setAccountEmail(session?.user.email ?? '')
      setAuthStatus(session ? 'signed-in' : 'signed-out')
    }

    void loadSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccountEmail(session?.user.email ?? '')
      setAuthStatus(session ? 'signed-in' : 'signed-out')

      if (!session) {
        setSelectedWorkspace(null)
        setWorkspaces([])
        setSelectedProject(null)
        setActivePage('today')
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (authStatus !== 'signed-in') {
      setWorkspaceStatus('checking')
      setWorkspaceError('')
      return
    }

    let cancelled = false

    async function loadWorkspaces() {
      setWorkspaceStatus('checking')
      setWorkspaceError('')

      const { data: membershipRows, error: membershipError } = await supabase
        .from('organization_members')
        .select('organization_id, role')

      if (cancelled) return

      if (membershipError) {
        setWorkspaceError(membershipError.message)
        setWorkspaceStatus('error')
        return
      }

      const memberships = (membershipRows ?? []) as Array<{
        organization_id: string
        role: string
      }>

      if (memberships.length === 0) {
        setWorkspaces([])
        setSelectedWorkspace(null)
        setWorkspaceStatus('setup')
        return
      }

      const organizationIds = memberships.map(
        (membership) => membership.organization_id,
      )

      const { data: organizationRows, error: organizationError } = await supabase
        .from('organizations')
        .select('id, name')
        .in('id', organizationIds)

      if (cancelled) return

      if (organizationError) {
        setWorkspaceError(organizationError.message)
        setWorkspaceStatus('error')
        return
      }

      const organizations = (organizationRows ?? []) as Array<{
        id: string
        name: string
      }>

      const loadedWorkspaces: Workspace[] = organizations.map((organization) => {
        const membership = memberships.find(
          (item) => item.organization_id === organization.id,
        )

        return {
          id: organization.id,
          name: organization.name,
          role: membership?.role ?? 'member',
        }
      })

      if (loadedWorkspaces.length === 0) {
        setWorkspaceError(
          'A membership was found, but its workspace could not be loaded. Please refresh or check the Supabase access policies.',
        )
        setWorkspaceStatus('error')
        return
      }

      setWorkspaces(loadedWorkspaces)

      if (loadedWorkspaces.length === 1) {
        setSelectedWorkspace(loadedWorkspaces[0])
        setWorkspaceStatus('ready')
      } else {
        setSelectedWorkspace(null)
        setWorkspaceStatus('choose')
      }
    }

    void loadWorkspaces()

    return () => {
      cancelled = true
    }
  }, [authStatus, workspaceReloadKey])

  useEffect(() => {
    localStorage.setItem('sitepulse.projects', JSON.stringify(projects))
  }, [projects])

  useEffect(() => {
    localStorage.setItem('sitepulse.tasks', JSON.stringify(tasks))
  }, [tasks])

  useEffect(() => {
    localStorage.setItem('sitepulse.updates', JSON.stringify(updates))
  }, [updates])

  useEffect(() => {
    localStorage.setItem('sitepulse.issueResolved', String(issueResolved))
  }, [issueResolved])

  useEffect(() => {
    localStorage.setItem('sitepulse.crewCount', String(crewCount))
  }, [crewCount])

  useEffect(() => {
    localStorage.setItem('sitepulse.machineCount', String(machineCount))
  }, [machineCount])

  function goToPage(page: Page) {
    setActivePage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function openProject(project: Project) {
    setSelectedProject(project)
    goToPage('project-details')
  }

  function openTaskForm() {
    setTaskProjectId(selectedProject?.id ?? projects[0]?.id ?? '')
    setIsTaskOpen(true)
  }

  function openUpdateForm() {
    setUpdateProjectId(selectedProject?.id ?? projects[0]?.id ?? '')
    setIsUpdateOpen(true)
  }

  function advanceTaskStatus(title: string) {
    setTasks((currentTasks) =>
      currentTasks.map((task) => {
        if (task.title !== title) return task

        let nextStatus: TaskStatus

        if (
          task.status === 'Planned' ||
          task.status === 'Next' ||
          task.status === 'Crew ready'
        ) {
          nextStatus = 'In progress'
        } else if (task.status === 'In progress') {
          nextStatus = 'Complete'
        } else {
          nextStatus = 'Planned'
        }

        return { ...task, status: nextStatus }
      }),
    )
  }

  function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const title = taskTitle.trim()
    const detail = taskDetail.trim()
    const taskProject = projects.find(
      (project) => project.id === taskProjectId,
    )

    if (!title || !detail || !taskProject) return

    setTasks((currentTasks) => [
      ...currentTasks,
      {
        title,
        detail,
        status: 'Planned',
        icon: 'clipboard',
        projectId: taskProject.id,
        projectName: taskProject.name,
      },
    ])

    setTaskTitle('')
    setTaskDetail('')
    setIsTaskOpen(false)
  }

  function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const name = projectName.trim()
    const location = projectLocation.trim()
    if (!name || !location) return

    const newProject: Project = {
      id: createId(),
      name,
      location,
      progress: 0,
      status: 'Active',
      statusColor: 'bg-lime-100 text-lime-800',
      tasks: 0,
      crew: 0,
    }

    setProjects((currentProjects) => [newProject, ...currentProjects])
    setProjectName('')
    setProjectLocation('')
    setIsProjectOpen(false)
    setSelectedProject(newProject)
    goToPage('project-details')
  }

  function saveUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const text = updateText.trim()
    const updateProject = projects.find(
      (project) => project.id === updateProjectId,
    )

    if (!text || !updateProject) return

    setUpdates((currentUpdates) => [
      {
        id: createId(),
        text,
        type: updateType,
        createdAt: new Date().toISOString(),
        projectId: updateProject.id,
        projectName: updateProject.name,
      },
      ...currentUpdates,
    ])

    setUpdateText('')
    setUpdateType('Progress')
    setIsUpdateOpen(false)
  }

  function openResourcesForm() {
    setCrewDraft(String(crewCount))
    setMachineDraft(String(machineCount))
    setIsResourcesOpen(true)
  }

  function saveResources(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const crew = Number(crewDraft)
    const machines = Number(machineDraft)

    if (
      !Number.isInteger(crew) ||
      crew < 0 ||
      !Number.isInteger(machines) ||
      machines < 0
    ) {
      return
    }

    setCrewCount(crew)
    setMachineCount(machines)
    setIsResourcesOpen(false)
  }

  async function handleSignOut() {
    setAccountError('')
    setIsSigningOut(true)

    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    } catch (error) {
      setAccountError(
        error instanceof Error
          ? error.message
          : 'Could not sign out. Please try again.',
      )
    } finally {
      setIsSigningOut(false)
    }
  }

  if (authStatus === 'checking') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f4f0] px-5">
        <div className="w-full max-w-md animate-pulse rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mx-auto h-12 w-40 rounded-xl bg-slate-200" />
          <div className="mx-auto mt-8 h-7 w-56 rounded-lg bg-slate-200" />
          <div className="mt-8 h-12 rounded-xl bg-slate-100" />
          <div className="mt-4 h-12 rounded-xl bg-slate-100" />
          <div className="mt-6 h-12 rounded-xl bg-lime-100" />
        </div>
      </main>
    )
  }

  if (authStatus === 'signed-out') {
    return (
      <AuthScreen
        onContinueDemo={() => setAuthStatus('signed-in')}
      />
    )
  }

  if (workspaceStatus === 'checking') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f4f0] px-5">
        <p className="animate-pulse text-sm font-medium text-slate-600">
          Checking your workspace…
        </p>
      </main>
    )
  }

  if (workspaceStatus === 'error') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f4f0] px-5">
        <section className="w-full max-w-md rounded-3xl border border-red-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">
            Could not check your workspace
          </h1>
          <p className="mt-3 break-words text-sm leading-6 text-red-700">
            {workspaceError}
          </p>
          <button
            type="button"
            onClick={() => setWorkspaceReloadKey((key) => key + 1)}
            className="mt-5 rounded-xl bg-[#101a2a] px-4 py-3 font-semibold text-white hover:bg-slate-800"
          >
            Try again
          </button>
        </section>
      </main>
    )
  }

  if (workspaceStatus === 'setup') {
    return (
      <WorkspaceSetup
        onCreated={() => setWorkspaceReloadKey((key) => key + 1)}
      />
    )
  }

  if (workspaceStatus === 'choose') {
    return (
      <WorkspaceChooser
        workspaces={workspaces}
        onChoose={(workspace) => {
          setSelectedWorkspace(workspace)
          setActivePage('today')
          setWorkspaceStatus('ready')
        }}
      />
    )
  }

  if (!selectedWorkspace) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f4f0] px-5">
        <section className="w-full max-w-md rounded-3xl border border-red-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">
            No workspace selected
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Refresh the page to reload your workspace access.
          </p>
          <button
            type="button"
            onClick={() => setWorkspaceReloadKey((key) => key + 1)}
            className="mt-5 rounded-xl bg-[#101a2a] px-4 py-3 font-semibold text-white hover:bg-slate-800"
          >
            Reload workspace
          </button>
        </section>
      </main>
    )
  }

  const projectTasks = selectedProject
    ? tasks.filter((task) => task.projectId === selectedProject.id)
    : []

  const projectUpdates = selectedProject
    ? updates.filter((update) => update.projectId === selectedProject.id)
    : []

  return (
    <div className="min-h-screen bg-[#f4f4f0] pb-24 text-slate-900 md:pb-8">
      <header className="border-b border-slate-200 bg-[#101a2a] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <button
            type="button"
            onClick={() => goToPage('today')}
            className="text-2xl font-black tracking-tight"
          >
            SITE<span className="text-lime-400">PULSE</span>
          </button>

          <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
            {([
              ['today', 'Today'],
              ['projects', 'Projects'],
              ['reports', 'Reports'],
              ['daily-log', 'Daily log'],
            ] as const).map(([page, label]) => {
              const isActive =
                activePage === page ||
                (page === 'projects' && activePage === 'project-details')

              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => goToPage(page)}
                  className={
                    isActive
                      ? 'text-lime-300'
                      : 'text-slate-300 hover:text-white'
                  }
                >
                  {label}
                </button>
              )
            })}
          </nav>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="hidden items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-sm text-slate-100 sm:flex">
              <CloudSun size={18} className="text-amber-300" />
              <span>24° Sunny</span>
            </div>

            <button
              type="button"
              aria-label="Notifications"
              className="rounded-full p-2 text-slate-200 hover:bg-white/10"
            >
              <Bell size={20} />
            </button>

            <button
              type="button"
              aria-label="Open account"
              title="Account"
              onClick={() => goToPage('account')}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-300 text-slate-700 hover:bg-lime-300"
            >
              <UserRound size={19} />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 pt-4 lg:px-8">
        <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm">
          <Building2 size={15} className="text-lime-700" />
          {selectedWorkspace.name}
        </p>

        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
          Demo reminder: projects, tasks, crew counts, and site updates are
          still saved only in this browser. They are not yet connected to your
          Supabase workspace. Use sample information only for now.
        </p>
      </div>

      {activePage === 'today' ? (
        <main className="mx-auto max-w-7xl px-5 py-7 lg:px-8 lg:py-10">
          <section className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
                Monday · 06 December
              </p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Good morning
              </h1>
              <p className="mt-2 text-slate-600">
                Here’s what’s happening on site today.
              </p>
            </div>

            <button
              type="button"
              onClick={openUpdateForm}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#101a2a] px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
            >
              <Plus size={18} />
              Add update
            </button>
          </section>

          <section className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
            <div className="relative overflow-hidden rounded-3xl bg-[#101a2a] p-6 text-white shadow-lg sm:p-8">
              <div className="pointer-events-none absolute -right-10 -top-14 h-56 w-56 rounded-full border border-white/10" />
              <div className="pointer-events-none absolute -right-2 -top-6 h-40 w-40 rounded-full border border-white/10" />

              <div className="relative">
                <div className="mb-6 flex items-center gap-2 text-sm font-medium text-slate-300">
                  <MapPin size={17} className="text-lime-300" />
                  Today on site
                </div>

                <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
                  <div>
                    <h2 className="max-w-xl text-2xl font-bold sm:text-3xl">
                      Riverbank Road Upgrade
                    </h2>
                    <p className="mt-2 text-sm text-slate-300">
                      Section B · Chainage 1+200
                    </p>
                  </div>

                  <div className="min-w-36">
                    <div className="mb-2 flex justify-between text-sm">
                      <span className="text-slate-300">Project progress</span>
                      <span className="font-bold text-lime-300">62%</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-white/15">
                      <div className="h-full w-[62%] rounded-full bg-lime-400" />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => goToPage('projects')}
                  className="mt-7 inline-flex items-center gap-2 rounded-xl bg-lime-400 px-5 py-3 font-bold text-slate-950 hover:bg-lime-300"
                >
                  View projects
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-lime-100 text-lime-800">
                  <ClipboardList size={20} />
                </div>
                <p className="text-sm text-slate-500">Planned today</p>
                <p className="mt-1 text-3xl font-bold">{tasks.length}</p>
                <p className="mt-1 text-sm text-slate-500">tasks</p>
              </div>

              <button
                type="button"
                onClick={openResourcesForm}
                className="rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-lime-400"
              >
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Users size={20} />
                </div>
                <p className="text-sm text-slate-500">Crew on site</p>
                <p className="mt-1 text-3xl font-bold">{crewCount}</p>
                <p className="mt-1 text-sm text-slate-500">people · Edit</p>
              </button>

              <button
                type="button"
                onClick={openResourcesForm}
                className="col-span-2 flex w-full items-center justify-between rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-lime-400"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                    <FolderOpen size={20} />
                  </span>
                  <span>
                    <span className="block font-semibold">
                      Resources assigned
                    </span>
                    <span className="block text-sm text-slate-500">
                      {machineCount} machines · 1 site
                    </span>
                  </span>
                </span>
                <ChevronRight size={19} className="text-slate-400" />
              </button>
            </div>
          </section>

          <section className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                    Work plan
                  </p>
                  <h2 className="mt-1 text-xl font-bold">Today’s tasks</h2>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-lg px-2 py-2 text-sm font-medium text-slate-600">
                    {tasks.length} tasks
                  </span>
                  <button
                    type="button"
                    onClick={openTaskForm}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#101a2a] px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus size={16} />
                    Add task
                  </button>
                  <ChevronDown
                    size={16}
                    className="hidden text-slate-500 sm:block"
                  />
                </div>
              </div>

              <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Users size={17} />
                  <span>{crewCount} crew</span>
                  <span className="mx-1 text-slate-300">·</span>
                  <FolderOpen size={17} />
                  <span>{machineCount} machines</span>
                </div>
                <button
                  type="button"
                  aria-label="More task options"
                  className="text-slate-400 hover:text-slate-700"
                >
                  <MoreHorizontal size={20} />
                </button>
              </div>

              <div>
                {tasks.map((task, index) => {
                  const Icon = taskIcons[task.icon] ?? ClipboardList

                  return (
                    <div
                      key={`${task.title}-${index}`}
                      className="flex items-center gap-3 border-b border-slate-100 py-4 last:border-0 sm:gap-4"
                    >
                      <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 sm:flex">
                        <Icon size={21} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3
                          className={`truncate font-semibold ${
                            task.status === 'Complete'
                              ? 'text-slate-400 line-through'
                              : ''
                          }`}
                        >
                          {task.title}
                        </h3>
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {task.projectName} · {task.detail}
                        </p>
                      </div>
                      <button
                        type="button"
                        title="Click to change task status"
                        aria-label={`${task.title}: ${task.status}. Click to change status.`}
                        onClick={() => advanceTaskStatus(task.title)}
                        className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${taskStatusStyle(task.status)}`}
                      >
                        {task.status}
                      </button>
                      <ChevronRight
                        size={18}
                        className="shrink-0 text-slate-400"
                      />
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="space-y-5">
              <div
                className={`rounded-3xl p-6 text-white shadow-sm ${
                  issueResolved ? 'bg-emerald-700' : 'bg-[#e95f25]'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15">
                    <TriangleAlert size={22} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white/80">
                      {issueResolved ? 'Status updated' : 'Needs attention'}
                    </p>
                    <h2 className="mt-1 text-xl font-bold">
                      {issueResolved ? 'Issue resolved' : '1 site issue'}
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-white/90">
                      Water line conflict near grid C3
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsIssueOpen(true)}
                      className="mt-4 inline-flex items-center gap-1 text-sm font-bold hover:underline"
                    >
                      View issue details <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                      Site diary
                    </p>
                    <h2 className="mt-1 text-lg font-bold">Daily log</h2>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                    <FileText size={20} />
                  </div>
                </div>

                {updates.length > 0 ? (
                  <div className="mt-4 space-y-3">
                    {updates.slice(0, 3).map((update) => (
                      <div
                        key={update.id}
                        className="rounded-xl bg-slate-50 p-4"
                      >
                        <p className="text-xs font-semibold uppercase tracking-wide text-lime-800">
                          {update.projectName} · {update.type} ·{' '}
                          {new Date(update.createdAt).toLocaleString()}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-slate-700">
                          {update.text}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    Record progress, weather, delays, and notes for today.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => goToPage('daily-log')}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-slate-800 hover:text-lime-800"
                >
                  <CalendarDays size={17} />
                  Open daily log
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </section>
        </main>
      ) : activePage === 'projects' ? (
        <main className="mx-auto max-w-7xl px-5 py-7 lg:px-8 lg:py-10">
          <section className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
                Your work
              </p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Projects
              </h1>
              <p className="mt-2 text-slate-600">
                A quick overview of your active civil works.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
                <FolderOpen size={18} />
                {projects.length} projects
              </span>
              <button
                type="button"
                onClick={() => setIsProjectOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#101a2a] px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Plus size={18} />
                <span className="hidden sm:inline">Add project</span>
                <span className="sm:hidden">Add</span>
              </button>
            </div>
          </section>

          <section className="grid gap-5 lg:grid-cols-2">
            {projects.map((project) => {
              const taskCount = tasks.filter(
                (task) => task.projectId === project.id,
              ).length

              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => openProject(project)}
                  className="w-full rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-lime-400 hover:shadow-md sm:p-7"
                >
                  <span className="flex items-start justify-between gap-4">
                    <span className="flex items-start gap-4">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#101a2a] text-lime-300">
                        <MapPin size={22} />
                      </span>
                      <span>
                        <span className="block text-lg font-bold">
                          {project.name}
                        </span>
                        <span className="mt-1 block text-sm text-slate-500">
                          {project.location}
                        </span>
                      </span>
                    </span>
                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${project.statusColor}`}
                    >
                      {project.status}
                    </span>
                  </span>

                  <span className="mt-6 block">
                    <span className="mb-2 flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-600">
                        Overall progress
                      </span>
                      <span className="font-bold text-slate-900">
                        {project.progress}%
                      </span>
                    </span>
                    <span className="block h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <span
                        className="block h-full rounded-full bg-lime-400"
                        style={{ width: `${project.progress}%` }}
                      />
                    </span>
                  </span>

                  <span className="mt-5 flex flex-wrap gap-3 border-t border-slate-100 pt-5 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
                      <ClipboardList size={16} />
                      {taskCount} tasks
                    </span>
                    <span className="inline-flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
                      <Users size={16} />
                      {project.crew} crew
                    </span>
                  </span>

                  <span className="mt-4 block text-sm font-semibold text-lime-800">
                    Open project details →
                  </span>
                </button>
              )
            })}
          </section>
        </main>
      ) : activePage === 'project-details' && selectedProject ? (
        <ProjectDetails
          project={selectedProject}
          tasks={projectTasks}
          updates={projectUpdates}
          onBack={() => goToPage('projects')}
        />
      ) : activePage === 'daily-log' ? (
        <DailyLog updates={updates} />
      ) : activePage === 'account' ? (
        <main className="mx-auto max-w-3xl px-5 py-7 lg:px-8 lg:py-10">
          <button
            type="button"
            onClick={() => goToPage('today')}
            className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950"
          >
            <ChevronRight size={18} className="rotate-180" />
            Back to dashboard
          </button>

          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-100 text-lime-800">
                <UserRound size={26} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  Your account
                </p>
                <h1 className="text-2xl font-bold text-slate-900">
                  Account settings
                </h1>
              </div>
            </div>

            <div className="mt-8 rounded-2xl bg-slate-50 p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Signed in as
              </p>
              <p className="mt-2 break-all font-semibold text-slate-900">
                {accountEmail || 'Signed-in account'}
              </p>
              <p className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                Current workspace
              </p>
              <p className="mt-2 font-semibold text-slate-900">
                {selectedWorkspace.name}
              </p>
            </div>

            {accountError && (
              <p
                role="alert"
                className="mt-5 rounded-xl bg-red-50 p-3 text-sm leading-5 text-red-700"
              >
                {accountError}
              </p>
            )}

            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={isSigningOut}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 font-bold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              <LogOut size={18} />
              {isSigningOut ? 'Signing out…' : 'Sign out'}
            </button>
          </section>
        </main>
      ) : (
        <Reports tasks={tasks} projects={projects} updates={updates} />
      )}

      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around">
          <button
            type="button"
            onClick={() => goToPage('today')}
            className={`flex flex-col items-center gap-1 px-2 py-1 ${
              activePage === 'today' ? 'text-lime-700' : 'text-slate-500'
            }`}
          >
            <CalendarDays size={19} />
            <span className="text-[11px]">Today</span>
          </button>

          <button
            type="button"
            onClick={() => goToPage('projects')}
            className={`flex flex-col items-center gap-1 px-2 py-1 ${
              activePage === 'projects' || activePage === 'project-details'
                ? 'text-lime-700'
                : 'text-slate-500'
            }`}
          >
            <FolderOpen size={19} />
            <span className="text-[11px]">Projects</span>
          </button>

          <button
            type="button"
            aria-label="Add site update"
            onClick={openUpdateForm}
            className="-mt-5 flex h-11 w-11 items-center justify-center rounded-full bg-lime-400 text-slate-950 shadow-lg ring-4 ring-[#f4f4f0]"
          >
            <Plus size={23} />
          </button>

          <button
            type="button"
            onClick={() => goToPage('reports')}
            className={`flex flex-col items-center gap-1 px-2 py-1 ${
              activePage === 'reports' ? 'text-lime-700' : 'text-slate-500'
            }`}
          >
            <ClipboardList size={19} />
            <span className="text-[11px]">Reports</span>
          </button>

          <button
            type="button"
            onClick={() => goToPage('daily-log')}
            className={`flex flex-col items-center gap-1 px-2 py-1 ${
              activePage === 'daily-log' ? 'text-lime-700' : 'text-slate-500'
            }`}
          >
            <FileText size={19} />
            <span className="text-[11px]">Daily log</span>
          </button>
        </div>
      </nav>

      {isResourcesOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setIsResourcesOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="resources-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="resources-title" className="text-xl font-bold">
                Site resources
              </h2>
              <button
                type="button"
                onClick={() => setIsResourcesOpen(false)}
                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <form onSubmit={saveResources} className="space-y-4">
              <label className="block text-sm font-medium">
                Crew on site
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={crewDraft}
                  onChange={(event) => setCrewDraft(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal"
                />
              </label>
              <label className="block text-sm font-medium">
                Machines assigned
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={machineDraft}
                  onChange={(event) => setMachineDraft(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal"
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300"
              >
                Save demo resources
              </button>
            </form>
          </div>
        </div>
      )}

      {isIssueOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setIsIssueOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="issue-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-orange-700">
                  Sample site issue · Grid C3
                </p>
                <h2 id="issue-title" className="mt-1 text-xl font-bold">
                  Water line conflict
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsIssueOpen(false)}
                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <p className="text-sm leading-6 text-slate-600">
              The planned culvert alignment may conflict with an existing water
              line. Confirm the site information with the responsible project
              team before work proceeds.
            </p>
            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
              This is demonstration content only—not an engineering assessment
              or instruction to proceed with construction.
            </p>
            <button
              type="button"
              onClick={() => setIssueResolved((current) => !current)}
              className="mt-5 w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300"
            >
              {issueResolved ? 'Reopen issue' : 'Mark as resolved'}
            </button>
          </div>
        </div>
      )}

      {isTaskOpen && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setIsTaskOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-form-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="task-form-title" className="text-xl font-bold">
                Add a task
              </h2>
              <button
                type="button"
                onClick={() => setIsTaskOpen(false)}
                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <form onSubmit={saveTask} className="space-y-4">
              <label className="block text-sm font-medium">
                Project
                <select
                  required
                  value={taskProjectId}
                  onChange={(event) => setTaskProjectId(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal"
                >
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium">
                Task name
                <input
                  required
                  value={taskTitle}
                  onChange={(event) => setTaskTitle(event.target.value)}
                  placeholder="e.g. Inspect drainage trench"
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal"
                />
              </label>

              <label className="block text-sm font-medium">
                Location or notes
                <input
                  required
                  value={taskDetail}
                  onChange={(event) => setTaskDetail(event.target.value)}
                  placeholder="e.g. Section A · Chainage 0+500"
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal"
                />
              </label>

              <button
                type="submit"
                className="w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300"
              >
                Add demo task
              </button>
            </form>
          </div>
        </div>
      )}

      {isProjectOpen && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setIsProjectOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-form-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="project-form-title" className="text-xl font-bold">
                Add a project
              </h2>
              <button
                type="button"
                onClick={() => setIsProjectOpen(false)}
                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <form onSubmit={saveProject} className="space-y-4">
              <label className="block text-sm font-medium">
                Project name
                <input
                  required
                  value={projectName}
                  onChange={(event) => setProjectName(event.target.value)}
                  placeholder="e.g. East Road Drainage"
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal"
                />
              </label>
              <label className="block text-sm font-medium">
                Location or section
                <input
                  required
                  value={projectLocation}
                  onChange={(event) => setProjectLocation(event.target.value)}
                  placeholder="e.g. Section A · Chainage 0+500"
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal"
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300"
              >
                Create demo project
              </button>
            </form>
          </div>
        </div>
      )}

      {isUpdateOpen && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setIsUpdateOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="update-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="update-title" className="text-xl font-bold">
                Add site update
              </h2>
              <button
                type="button"
                onClick={() => setIsUpdateOpen(false)}
                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <form onSubmit={saveUpdate} className="space-y-4">
              <label className="block text-sm font-medium">
                Project
                <select
                  required
                  value={updateProjectId}
                  onChange={(event) => setUpdateProjectId(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal"
                >
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium">
                Update
                <textarea
                  required
                  rows={4}
                  value={updateText}
                  onChange={(event) => setUpdateText(event.target.value)}
                  placeholder="What happened on site?"
                  className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal"
                />
              </label>

              <label className="block text-sm font-medium">
                Type
                <select
                  value={updateType}
                  onChange={(event) => setUpdateType(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal"
                >
                  <option>Progress</option>
                  <option>Delay or issue</option>
                  <option>Safety note</option>
                </select>
              </label>

              <button
                type="submit"
                className="w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300"
              >
                Save demo update
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default App