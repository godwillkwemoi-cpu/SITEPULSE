import { useEffect, useRef, useState, type FormEvent } from 'react'
import AuthScreen from './AuthScreen'
import LandingPage from './LandingPage'
import DailyLog from './DailyLog'
import ProjectDetails from './ProjectDetails'
import Reports from './Reports'
import LoadingSkeleton from './LoadingSkeleton'
import PhotoGrid from './PhotoGrid'
import PhotoPicker from './PhotoPicker'
import WorkspaceChooser from './WorkspaceChooser'
import DashboardHome, { type ActivityItem } from './DashboardHome'
import BottomNav, { type SheetAction } from './BottomNav'
import emblem from './assets/launch-emblem.png'
import FeedbackButton from './FeedbackButton'
import AiImprove from './AiImprove'
import AiAssistant from './AiAssistant'
import GettingStarted, { markReportShared, resetGuide } from './GettingStarted'
import { createProject, loadProjects, updateProjectProgress, type Project } from './lib/projects'
import {
  createTask,
  loadTasks,
  updateTaskStatus,
  updateTaskDetails,
  type Task as SupabaseTask,
  type TaskStatus as SupabaseTaskStatus,
} from './lib/tasks'
import {
  compressImage,
  createSiteUpdate,
  loadSiteUpdates,
  MAX_PHOTOS_PER_UPDATE,
  type SiteUpdateRecord,
} from './lib/site-updates'
import {
  createCrewMember,
  createEquipment,
  deleteCrewMember,
  deleteEquipment,
  loadCrewMembers,
  loadEquipment,
  updateCrewMemberStatus,
  updateEquipmentStatus,
  type CrewMember,
  type CrewStatus,
  type EquipmentRecord,
  type EquipmentStatus,
} from './lib/resources'
import {
  assignCrewMember,
  assignEquipment,
  loadCrewAssignments,
  loadEquipmentAssignments,
  releaseCrewAssignment,
  releaseEquipmentAssignment,
} from './lib/assignments'
import { supabase } from './lib/supabase'
import { flushOutbox, onPendingChange, pendingOperations } from './lib/offline'
import {
  Bell,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FileText,
  FolderOpen,
  Layers,
  Power,
  MapPin,
  Pencil,
  Plus,
  Shovel,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserRound,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

type TaskStatus = 'Planned' | 'In progress' | 'Complete'
type TaskIconName = 'shovel' | 'layers' | 'check' | 'clipboard'
type Page =
  | 'today'
  | 'tasks'
  | 'projects'
  | 'reports'
  | 'daily-log'
  | 'project-details'
  | 'account'

type AuthStatus = 'checking' | 'signed-out' | 'signed-in'
type PublicEntryView = 'landing' | 'sign-in' | 'sign-up'
type PwaInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>
}
type WorkspaceStatus = 'checking' | 'setup' | 'choose' | 'ready' | 'error'
type ProjectsStatus = 'loading' | 'ready' | 'error'
type ResourceTab = 'crew' | 'equipment'
type TaskDateFilter = 'all' | 'today' | 'overdue' | 'upcoming' | 'unscheduled'
type CrewAssignmentRecord = Awaited<ReturnType<typeof loadCrewAssignments>>[number]
type EquipmentAssignmentRecord = Awaited<ReturnType<typeof loadEquipmentAssignments>>[number]

type Workspace = {
  id: string
  name: string
  role: string
}

type WorkspaceMember = {
  user_id: string
  email: string | null
  display_name: string | null
  role: string
  created_at: string
}

type Task = {
  id: string
  title: string
  detail: string
  status: TaskStatus
  scheduledFor: string | null
  icon: TaskIconName
  projectId: string
  projectName: string
  createdAt?: string
}

type SiteUpdate = {
  id: string
  text: string
  type: string
  createdAt: string
  projectId: string
  projectName: string
  photoPaths: string[]
  createdBy: string | null
}

type AppNotification = {
  id: string
  title: string
  detail: string
  when: string
  targetPage: Page
  taskFilter: TaskDateFilter | null
}

function fromSupabaseTask(task: SupabaseTask, projectName: string): Task {
  const status: TaskStatus =
    task.status === 'in_progress'
      ? 'In progress'
      : task.status === 'complete'
        ? 'Complete'
        : 'Planned'

  return {
    id: task.id,
    title: task.title,
    detail: task.description,
    status,
    scheduledFor: task.scheduled_for,
    createdAt: task.created_at,
    icon: 'clipboard',
    projectId: task.project_id,
    projectName,
  }
}

function toSupabaseTaskStatus(status: TaskStatus): SupabaseTaskStatus {
  if (status === 'In progress') return 'in_progress'
  if (status === 'Complete') return 'complete'
  return 'planned'
}

function fromSupabaseUpdate(
  update: SiteUpdateRecord,
  projectName: string,
): SiteUpdate {
  return {
    id: update.id,
    text: update.body,
    type:
  update.update_type === 'delay_or_issue'
    ? 'Delay or issue'
    : update.update_type === 'safety_note'
      ? 'Safety note'
      : 'Progress',
    createdAt: update.created_at,
    projectId: update.project_id,
    projectName,
    photoPaths: update.photo_paths ?? [],
    createdBy: update.created_by,
  }
}


function timeGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function localDateInputValue() {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatScheduledTaskDate(dateValue: string) {
  const [year, month, day] = dateValue.split('-').map(Number)
  if (!year || !month || !day) return dateValue
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

function assignmentFailureMessage(
  error: unknown,
  resourceType: 'crew member' | 'equipment item',
) {
  const errorRecord =
    error && typeof error === 'object'
      ? (error as { code?: unknown; message?: unknown; details?: unknown })
      : null
  const code = typeof errorRecord?.code === 'string' ? errorRecord.code : ''
  const message =
    typeof errorRecord?.message === 'string' ? errorRecord.message : ''
  const details =
    typeof errorRecord?.details === 'string' ? errorRecord.details : ''
  const combinedMessage = `${message} ${details}`

  if (
    code === '23505' ||
    combinedMessage.includes('project_crew_one_active_assignment_per_workspace_idx') ||
    combinedMessage.includes('project_equipment_one_active_assignment_per_workspace_idx')
  ) {
    return `This ${resourceType} already has an active assignment in this workspace. Release the existing assignment from its current project before assigning it here.`
  }

  return message || `Could not save the ${resourceType} assignment. Please try again.`
}

async function supabaseFunctionErrorMessage(error: unknown, fallback: string) {
  const errorRecord =
    error && typeof error === 'object'
      ? (error as { message?: unknown; context?: unknown })
      : null
  let message = typeof errorRecord?.message === 'string' ? errorRecord.message : fallback
  const context = errorRecord?.context

  if (context instanceof Response) {
    const responseBody = await context.clone().json().catch(() => null) as
      | { error?: unknown }
      | null
    if (typeof responseBody?.error === 'string') message = responseBody.error
  }

  return message || fallback
}

type TeamManagementResponse = {
  ok?: boolean
  error?: string
  message?: string
  members?: WorkspaceMember[]
}

async function invokeTeamManagement(
  body: Record<string, string>,
): Promise<TeamManagementResponse> {
  const { data, error } = await supabase.functions.invoke(
    'invite-workspace-member',
    { body },
  )

  if (error) {
    throw new Error(
      await supabaseFunctionErrorMessage(error, 'Could not complete the team request.'),
    )
  }

  const response = data as TeamManagementResponse | null
  if (!response) throw new Error('The team service returned an empty response.')
  if (response.error) throw new Error(response.error)
  return response
}

const taskIcons: Record<TaskIconName, LucideIcon> = {
  shovel: Shovel,
  layers: Layers,
  check: Check,
  clipboard: ClipboardList,
}

function taskStatusStyle(status: TaskStatus) {
  if (status === 'Complete') return 'bg-emerald-100 text-emerald-800'
  if (status === 'In progress') return 'bg-lime-100 text-lime-800'
  return 'bg-sky-100 text-sky-800'
}

function WorkspaceSetup({ onCreated }: { onCreated: () => void }) {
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
        <h1 className="text-2xl font-bold">Create your workspace</h1>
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
              className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300 disabled:opacity-60"
          >
            {isSubmitting ? 'Creating workspace…' : 'Create workspace'}
          </button>
        </form>
      </section>
    </main>
  )
}

function SetPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')

    if (password.length < 8) {
      setErrorMessage('Use at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setErrorMessage('The passwords do not match.')
      return
    }

    setIsSaving(true)
    try {
      const { error } = await supabase.auth.updateUser({
        password,
        data: { password_set: true },
      })
      if (error) throw error
      onDone()
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Could not save your password. Please try again.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f4f0] px-5 py-10">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
        <h1 className="text-2xl font-bold">Set your password</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Choose a password so you can sign in to SITEPULSE again later.
        </p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-slate-700">
            New password
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Confirm password
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
            />
          </label>
          {errorMessage && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {errorMessage}
            </p>
          )}
          <button
            type="submit"
            disabled={isSaving}
            className="w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300 disabled:opacity-60"
          >
            {isSaving ? 'Saving…' : 'Save password'}
          </button>
        </form>
      </section>
    </main>
  )
}

function isRunningAsInstalledApp() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
    new URLSearchParams(window.location.search).get('source') === 'app'
  )
}

function firstPublicView(): PublicEntryView {
  if (window.location.hash.includes('type=recovery')) return 'sign-in'
  return isRunningAsInstalledApp() ? 'sign-in' : 'landing'
}

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(`sitepulse.cache.${key}`)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeCache(key: string, value: unknown) {
  try {
    localStorage.setItem(`sitepulse.cache.${key}`, JSON.stringify(value))
  } catch {
    // Storage unavailable; the app still works online.
  }
}

type PendingUpdate = {
  localId: string
  organizationId: string
  projectId: string
  updateType: string
  body: string
  createdAt: string
}

const PENDING_UPDATES_KEY = 'sitepulse.pending.updates'

function readPendingUpdates(): PendingUpdate[] {
  try {
    const raw = localStorage.getItem(PENDING_UPDATES_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as PendingUpdate[]) : []
  } catch {
    return []
  }
}

function writePendingUpdates(list: PendingUpdate[]) {
  try {
    localStorage.setItem(PENDING_UPDATES_KEY, JSON.stringify(list))
  } catch {
    // Storage unavailable.
  }
}

// Offline, an expired login cannot be renewed. Use the login saved on this phone so the
// person can still open their saved data. Every request to the server still needs a valid login.
function readStoredUser(): { id: string; email: string; name: string } | null {
  try {
    const key = Object.keys(localStorage).find(
      (k) => k.startsWith('sb-') && k.endsWith('-auth-token'),
    )
    if (!key) return null
    const parsed = JSON.parse(localStorage.getItem(key) ?? 'null') as {
      user?: {
        id?: string
        email?: string
        user_metadata?: { full_name?: unknown; name?: unknown }
      }
    } | null
    const user = parsed?.user
    if (!user?.id) return null
    const name = user.user_metadata?.full_name ?? user.user_metadata?.name ?? ''
    return { id: user.id, email: user.email ?? '', name: typeof name === 'string' ? name : '' }
  } catch {
    return null
  }
}

const WORKSPACE_CACHE_KEY = 'sitepulse.cache.workspaces'

function readCachedWorkspaces(userId: string): Workspace[] {
  try {
    const raw = localStorage.getItem(`${WORKSPACE_CACHE_KEY}.${userId}`)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as Workspace[]) : []
  } catch {
    return []
  }
}

function writeCachedWorkspaces(userId: string, list: Workspace[]) {
  try {
    localStorage.setItem(`${WORKSPACE_CACHE_KEY}.${userId}`, JSON.stringify(list))
  } catch {
    // Storage unavailable; the app still works online.
  }
}

function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>('checking')
   const [publicEntryView, setPublicEntryView] =
    useState<PublicEntryView>(firstPublicView)
  const [installPrompt, setInstallPrompt] = useState<PwaInstallPromptEvent | null>(null)
  const [isAppInstalled, setIsAppInstalled] = useState(false)
  const [accountEmail, setAccountEmail] = useState('')
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [needsPassword, setNeedsPassword] = useState(false)
  const [guideTick, setGuideTick] = useState(0)
  const [isRecovering, setIsRecovering] = useState(() =>
    window.location.hash.includes('type=recovery'),
  )
  const [activePage, setActivePage] = useState<Page>('today')
  const [isPageLoading, setIsPageLoading] = useState(false)
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)

  const [workspaceStatus, setWorkspaceStatus] =
    useState<WorkspaceStatus>('checking')
  const [workspaceError, setWorkspaceError] = useState('')
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [selectedWorkspace, setSelectedWorkspace] = useState<Workspace | null>(
    null,
  )
  const [workspaceReloadKey, setWorkspaceReloadKey] = useState(0)

  const [projects, setProjects] = useState<Project[]>([])
  const [projectsStatus, setProjectsStatus] =
    useState<ProjectsStatus>('loading')
  const [projectsError, setProjectsError] = useState('')
  const [projectProgressDraft, setProjectProgressDraft] = useState(0)
  const [projectProgressError, setProjectProgressError] = useState('')
  const [projectProgressSaved, setProjectProgressSaved] = useState(false)
  const [isSavingProjectProgress, setIsSavingProjectProgress] = useState(false)

  const [tasks, setTasks] = useState<Task[]>([])
  const [taskError, setTaskError] = useState('')
  const [taskEditError, setTaskEditError] = useState('')
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [editTaskTitle, setEditTaskTitle] = useState('')
  const [editTaskDescription, setEditTaskDescription] = useState('')
  const [editTaskScheduledFor, setEditTaskScheduledFor] = useState('')
  const [isSavingTaskEdit, setIsSavingTaskEdit] = useState(false)
  const [taskDateFilter, setTaskDateFilter] = useState<TaskDateFilter>('all')
  const [isSavingTask, setIsSavingTask] = useState(false)
  const [isTaskOpen, setIsTaskOpen] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDetail, setTaskDetail] = useState('')
  const [taskScheduledFor, setTaskScheduledFor] = useState('')
  const [taskProjectId, setTaskProjectId] = useState('')

  const [isProjectOpen, setIsProjectOpen] = useState(false)
  const [projectName, setProjectName] = useState('')
  const [projectLocation, setProjectLocation] = useState('')
  const [projectFormError, setProjectFormError] = useState('')
  const [isSavingProject, setIsSavingProject] = useState(false)

  const [updates, setUpdates] = useState<SiteUpdate[]>([])
  const [siteUpdateError, setSiteUpdateError] = useState('')
  const [isSavingUpdate, setIsSavingUpdate] = useState(false)
  const [isUpdateOpen, setIsUpdateOpen] = useState(false)
  const [updateText, setUpdateText] = useState('')
  const [updateType, setUpdateType] = useState('progress')
    const [updateProjectId, setUpdateProjectId] = useState('')
  const [updatePhotos, setUpdatePhotos] = useState<File[]>([])

  const [crewMembers, setCrewMembers] = useState<CrewMember[]>([])
  const [equipment, setEquipment] = useState<EquipmentRecord[]>([])
  const [resourcesLoading, setResourcesLoading] = useState(false)
  const [resourcesError, setResourcesError] = useState('')
  const [isResourcesOpen, setIsResourcesOpen] = useState(false)
  const [resourceTab, setResourceTab] = useState<ResourceTab>('crew')
  const [isSavingResource, setIsSavingResource] = useState(false)
  const [crewName, setCrewName] = useState('')
  const [crewRole, setCrewRole] = useState('')
  const [crewPhone, setCrewPhone] = useState('')
  const [equipmentName, setEquipmentName] = useState('')
  const [equipmentType, setEquipmentType] = useState('')
  const [equipmentAssetTag, setEquipmentAssetTag] = useState('')
  const [crewAssignments, setCrewAssignments] = useState<CrewAssignmentRecord[]>([])
  const [equipmentAssignments, setEquipmentAssignments] = useState<EquipmentAssignmentRecord[]>([])
  const [assignmentsLoading, setAssignmentsLoading] = useState(false)
  const [assignmentError, setAssignmentError] = useState('')
  const [crewAssignmentSelection, setCrewAssignmentSelection] = useState('')
  const [equipmentAssignmentSelection, setEquipmentAssignmentSelection] = useState('')
  const [isAssigningCrew, setIsAssigningCrew] = useState(false)
  const [isAssigningEquipment, setIsAssigningEquipment] = useState(false)
  const [releasingAssignmentId, setReleasingAssignmentId] = useState<string | null>(null)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [isSignOutConfirming, setIsSignOutConfirming] = useState(false)
  const [accountError, setAccountError] = useState('')
  const [profileName, setProfileName] = useState('')
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')
  const [profileError, setProfileError] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [isSavingPassword, setIsSavingPassword] = useState(false)
  const [passwordMessage, setPasswordMessage] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [memberInviteEmail, setMemberInviteEmail] = useState('')
  const [memberInviteRole, setMemberInviteRole] = useState('engineer')
  const [isInvitingMember, setIsInvitingMember] = useState(false)
  const [memberInviteMessage, setMemberInviteMessage] = useState('')
  const [memberInviteError, setMemberInviteError] = useState('')
  const [teamMembers, setTeamMembers] = useState<WorkspaceMember[]>([])
  const [teamMembersWorkspaceId, setTeamMembersWorkspaceId] = useState<string | null>(null)
  const [teamMembersLoading, setTeamMembersLoading] = useState(false)
  const [teamMembersError, setTeamMembersError] = useState('')
  const [teamMembersMessage, setTeamMembersMessage] = useState('')
  const [teamMembersReloadKey, setTeamMembersReloadKey] = useState(0)
  const [memberActionUserId, setMemberActionUserId] = useState<string | null>(null)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [feedbackSignal, setFeedbackSignal] = useState(0)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const notificationsRef = useRef<HTMLDivElement | null>(null)
    const [readNotificationIds, setReadNotificationIds] = useState<string[]>([])
  const [isOnline, setIsOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )
  const [pendingCount, setPendingCount] = useState(0)
  const [syncTick, setSyncTick] = useState(0)
  // The project this device shows on the dashboard, per workspace.
  const [featuredChoice, setFeaturedChoice] = useState('')
  const isSyncingRef = useRef(false)

  // Moves updates saved by the previous version of the app into the new queue.
  async function moveOldPendingUpdates() {
    const queue = readPendingUpdates()
    if (queue.length === 0 || !navigator.onLine) return
    writePendingUpdates([])
    const remaining: PendingUpdate[] = []
    for (const item of queue) {
      try {
        await createSiteUpdate(item)
      } catch {
        remaining.push(item)
      }
    }
    writePendingUpdates(remaining)
  }

  async function syncPendingWork() {
    if (isSyncingRef.current || !navigator.onLine) return
    isSyncingRef.current = true
    try {
      await moveOldPendingUpdates()
      // Reload the lists only if something was uploaded.
      if ((await flushOutbox()) > 0) setSyncTick((tick) => tick + 1)
    } finally {
      isSyncingRef.current = false
    }
  }

  const syncRef = useRef(syncPendingWork)
  syncRef.current = syncPendingWork

  useEffect(() => onPendingChange(setPendingCount), [currentUserId])

  useEffect(() => {
    function goOnline() {
      setIsOnline(true)
      void syncRef.current()
    }
    function goOffline() {
      setIsOnline(false)
    }
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    void syncRef.current()
    // Weak site networks do not always report "online", so also retry regularly.
    const retry = window.setInterval(() => void syncRef.current(), 30000)
    // Also retry as soon as the app is brought back to the screen.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void syncRef.current()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(retry)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [selectedWorkspace?.id])

  const featuredKey = `sitepulse.featured.${selectedWorkspace?.id ?? ''}`
  const featuredId = featuredChoice || localStorage.getItem(featuredKey)
  const featuredProject = projects.find((project) => project.id === featuredId) ?? projects[0]

  function chooseFeaturedProject(projectId: string) {
    localStorage.setItem(featuredKey, projectId)
    setFeaturedChoice(projectId)
  }

  // Tells the person what is waiting and why, since a phone has no console.
  async function showPendingWork() {
    const names = { projects: 'Project', tasks: 'Task', site_updates: 'Site update' }
    const items = await pendingOperations()
    window.alert(
      items
        .map((item) => `${names[item.table]} (${item.kind}): ${item.error ?? 'waiting to upload'}`)
        .join('\n\n') || 'Nothing is waiting.',
    )
    void syncRef.current()
  }

  // A saved choice belongs to one workspace.
  useEffect(() => setFeaturedChoice(''), [selectedWorkspace?.id])

  const currentRole = selectedWorkspace?.role
  const canManageWorkspace = currentRole === 'owner' || currentRole === 'admin'
  const inviteRoles =
    currentRole === 'owner'
      ? ['admin', 'engineer', 'viewer']
      : currentRole === 'admin'
        ? ['engineer', 'viewer']
        : []
  const canManageTeamMember = (member: WorkspaceMember) =>
    member.role !== 'owner' &&
    (currentRole === 'owner' ||
      (currentRole === 'admin' &&
        (member.role === 'engineer' || member.role === 'viewer')))
  const selectedInviteRole = inviteRoles.includes(memberInviteRole)
    ? memberInviteRole
    : inviteRoles[0] ?? 'engineer'
  const canEditWork = canManageWorkspace || currentRole === 'engineer'
  const canManageResources = canManageWorkspace
  const canManageAssignments = canEditWork
  const canWriteSiteUpdates = canEditWork
  const canEditTasks = canEditWork

  const activeCrewCount = crewMembers.filter(
    (member) => member.status === 'active',
  ).length
  const equipmentCount = equipment.filter(
    (item) => item.status !== 'retired',
  ).length

  useEffect(() => {
    let mounted = true

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession()

      if (!mounted) return

      const networkProblem =
        !navigator.onLine ||
        (error as { name?: string } | null)?.name === 'AuthRetryableFetchError'
      if ((error || !data.session) && networkProblem) {
        const stored = readStoredUser()
        if (stored) {
          setAccountEmail(stored.email)
          setCurrentUserId(stored.id)
          setProfileName(stored.name)
          setAuthStatus('signed-in')
          return
        }
      }

      if (error) {
        setAuthStatus('signed-out')
        return
      }

      const session = data.session
      setAccountEmail(session?.user.email ?? '')
      setCurrentUserId(session?.user.id ?? null)
      setNeedsPassword(
        Boolean(session?.user.invited_at) &&
          session?.user.user_metadata?.password_set !== true,
      )
      setNeedsPassword(
        Boolean(session?.user.invited_at) &&
          session?.user.user_metadata?.password_set !== true,
      )
      const storedName = session?.user.user_metadata?.full_name ?? session?.user.user_metadata?.name ?? ''
      setProfileName(typeof storedName === 'string' ? storedName : '')
      setAuthStatus(session ? 'signed-in' : 'signed-out')
    }

    void loadSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setIsRecovering(true)
      if (event === 'INITIAL_SESSION' && !session && readStoredUser()) return
      setAccountEmail(session?.user.email ?? '')
      setCurrentUserId(session?.user.id ?? null)
      setNeedsPassword(
        Boolean(session?.user.invited_at) &&
          session?.user.user_metadata?.password_set !== true,
      )
      const storedName = session?.user.user_metadata?.full_name ?? session?.user.user_metadata?.name ?? ''
      setProfileName(typeof storedName === 'string' ? storedName : '')
      setAuthStatus(session ? 'signed-in' : 'signed-out')

      if (!session) {
        setSelectedWorkspace(null)
        setWorkspaces([])
        setSelectedProject(null)
        setActivePage('today')
               setPublicEntryView(firstPublicView())
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
   

    setIsAppInstalled(
      window.matchMedia?.('(display-mode: standalone)').matches ?? false,
    )

    function captureInstallPrompt(event: Event) {
      event.preventDefault()
      setInstallPrompt(event as PwaInstallPromptEvent)
    }

    function markInstalled() {
      setIsAppInstalled(true)
      setInstallPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', captureInstallPrompt)
    window.addEventListener('appinstalled', markInstalled)

    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      void navigator.serviceWorker
        .register('/sw.js')
        .catch((error: unknown) => {
          console.warn('SITEPULSE offline support could not be enabled:', error)
        })
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', captureInstallPrompt)
      window.removeEventListener('appinstalled', markInstalled)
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

      const userId =
        readStoredUser()?.id ?? (await supabase.auth.getSession()).data.session?.user.id
      if (cancelled) return

      if (!userId) {
        setWorkspaceError('Could not confirm your account.')
        setWorkspaceStatus('error')
        return
      }

      const openFromCache = (): boolean => {
        const cached = readCachedWorkspaces(userId)
        if (cached.length === 0) return false
        setWorkspaces(cached)
        if (cached.length === 1) {
          setSelectedWorkspace(cached[0])
          setWorkspaceStatus('ready')
        } else {
          setSelectedWorkspace(null)
          setWorkspaceStatus('choose')
        }
        return true
      }

      // Show the saved workspace straight away, then refresh from the network behind it.
      openFromCache()

      const { data: membershipRows, error: membershipError } = await supabase
        .from('organization_members')
        .select('organization_id, role')
        .eq('user_id', userId)

      if (cancelled) return

            if (membershipError) {
        if (openFromCache()) return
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
        if (openFromCache()) return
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
          'Your membership was found, but its workspace could not be loaded.',
        )
        setWorkspaceStatus('error')
        return
      }

      writeCachedWorkspaces(userId, loadedWorkspaces)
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
    const workspace = selectedWorkspace

    if (workspaceStatus !== 'ready' || !workspace) {
      setProjects([])
      setProjectsStatus('loading')
      setProjectsError('')
      return
    }

    const workspaceId = workspace.id
    let cancelled = false

    async function fetchProjects() {
      const cachedFirst = readCache<Project[]>(`projects.${workspaceId}`)
      if (cachedFirst) {
        setProjects(cachedFirst)
        setProjectsStatus('ready')
      } else {
        setProjectsStatus('loading')
      }
      setProjectsError('')

      try {
        const loadedProjects = await loadProjects(workspaceId)
        if (cancelled) return

            writeCache(`projects.${workspaceId}`, loadedProjects)
        setProjects(loadedProjects)
        setProjectsStatus('ready')
      } catch (error) {
        if (cancelled) return

        const cachedProjects = readCache<Project[]>(`projects.${workspaceId}`)
        if (cachedProjects) {
          setProjects(cachedProjects)
          setProjectsStatus('ready')
          return
        }

        setProjectsError(
          error instanceof Error
            ? error.message
            : 'Could not load projects. Please try again.',
        )
        setProjectsStatus('error')
      }
    }

    void fetchProjects()

    return () => {
      cancelled = true
    }
  }, [workspaceStatus, selectedWorkspace?.id, syncTick])

  useEffect(() => {
    const workspace = selectedWorkspace

    if (workspaceStatus !== 'ready' || !workspace) {
      setTasks([])
      setTaskError('')
      return
    }

    const organizationId = workspace.id
    let cancelled = false

    async function fetchTasks() {
      setTaskError('')

      const cachedFirst = readCache<SupabaseTask[]>(`tasks.${organizationId}`)
      if (cachedFirst) {
        setTasks(
          cachedFirst.map((task) =>
            fromSupabaseTask(
              task,
              projects.find((project) => project.id === task.project_id)?.name ?? 'Project',
            ),
          ),
        )
      }

      try {
            const loadedTasks = await loadTasks(organizationId)
        if (cancelled) return

        writeCache(`tasks.${organizationId}`, loadedTasks)
        setTasks(
          loadedTasks.map((task) => {
            const projectName =
              projects.find((project) => project.id === task.project_id)?.name ??
              'Project'

            return fromSupabaseTask(task, projectName)
          }),
        )
      } catch (error) {
          if (cancelled) return

        const cachedTasks = readCache<SupabaseTask[]>(`tasks.${organizationId}`)
        if (cachedTasks) {
          setTasks(
            cachedTasks.map((task) =>
              fromSupabaseTask(
                task,
                projects.find((project) => project.id === task.project_id)?.name ?? 'Project',
              ),
            ),
          )
          return
        }

        setTaskError(
          error instanceof Error
            ? error.message
            : 'Could not load tasks. Please try again.',
        )
      }
    }

    void fetchTasks()

    return () => {
      cancelled = true
    }
  }, [workspaceStatus, selectedWorkspace?.id, projects, syncTick])

  useEffect(() => {
    const workspace = selectedWorkspace

    if (workspaceStatus !== 'ready' || !workspace) {
      setUpdates([])
      setSiteUpdateError('')
      return
    }

    const organizationId = workspace.id
    let cancelled = false

    async function fetchSiteUpdates() {
      setSiteUpdateError('')

      const cachedFirst = readCache<SiteUpdateRecord[]>(`updates.${organizationId}`)
      if (cachedFirst) {
        setUpdates(
          cachedFirst.map((record) =>
            fromSupabaseUpdate(
              record,
              projects.find((project) => project.id === record.project_id)?.name ?? 'Project',
            ),
          ),
        )
      }

      try {
        const records = await loadSiteUpdates(organizationId)
        if (cancelled) return

        writeCache(`updates.${organizationId}`, records)
        setUpdates(
          records.map((record) => {
            const projectName =
              projects.find((project) => project.id === record.project_id)?.name ??
              'Project'

            return fromSupabaseUpdate(record, projectName)
          }),
        )
      } catch (error) {
                if (cancelled) return

        const cachedUpdates = readCache<SiteUpdateRecord[]>(`updates.${organizationId}`)
        if (cachedUpdates) {
          setUpdates(
            cachedUpdates.map((record) =>
              fromSupabaseUpdate(
                record,
                projects.find((project) => project.id === record.project_id)?.name ?? 'Project',
              ),
            ),
          )
          return
        }

        setSiteUpdateError(
          error instanceof Error
            ? error.message
            : 'Could not load site updates. Please try again.',
        )
      }
    }

    void fetchSiteUpdates()

    return () => {
      cancelled = true
    }
  }, [workspaceStatus, selectedWorkspace?.id, projects, syncTick])

  useEffect(() => {
    const workspace = selectedWorkspace

    if (workspaceStatus !== 'ready' || !workspace) {
      setCrewMembers([])
      setEquipment([])
      setResourcesError('')
      setResourcesLoading(false)
      return
    }

    const organizationId = workspace.id
    let cancelled = false

    async function fetchResources() {
      setResourcesLoading(true)
      setResourcesError('')

      try {
        const [loadedCrew, loadedEquipment] = await Promise.all([
          loadCrewMembers(organizationId),
          loadEquipment(organizationId),
        ])

                if (cancelled) return
        writeCache(`crew.${organizationId}`, loadedCrew)
        writeCache(`equipment.${organizationId}`, loadedEquipment)
        setCrewMembers(loadedCrew)
        setEquipment(loadedEquipment)
      } catch (error) {
        if (cancelled) return
        const cachedCrew = readCache<CrewMember[]>(`crew.${organizationId}`)
        const cachedEquipment = readCache<EquipmentRecord[]>(`equipment.${organizationId}`)
        if (cachedCrew && cachedEquipment) {
          setCrewMembers(cachedCrew)
          setEquipment(cachedEquipment)
          return
        }
        setResourcesError(
          error instanceof Error
            ? error.message
            : 'Could not load crew and equipment. Please try again.',
        )
      } finally {
        if (!cancelled) setResourcesLoading(false)
      }
    }

    void fetchResources()
    return () => {
      cancelled = true
    }
  }, [workspaceStatus, selectedWorkspace?.id])

  useEffect(() => {
    const workspace = selectedWorkspace
    const project = selectedProject

    if (workspaceStatus !== 'ready' || !workspace || !project) {
      setCrewAssignments([])
      setEquipmentAssignments([])
      setAssignmentError('')
      setAssignmentsLoading(false)
      return
    }

    const workspaceId = workspace.id
    const projectId = project.id
    let cancelled = false
    setAssignmentsLoading(true)
    setAssignmentError('')

    async function fetchAssignments() {
      try {
        const [loadedCrewAssignments, loadedEquipmentAssignments] = await Promise.all([
          loadCrewAssignments(workspaceId, projectId),
          loadEquipmentAssignments(workspaceId, projectId),
        ])
        if (cancelled) return
        setCrewAssignments(loadedCrewAssignments)
        setEquipmentAssignments(loadedEquipmentAssignments)
      } catch (error) {
        if (cancelled) return
        setAssignmentError(
          error instanceof Error
            ? error.message
            : 'Could not load this project’s crew and equipment assignments.',
        )
      } finally {
        if (!cancelled) setAssignmentsLoading(false)
      }
    }

    void fetchAssignments()
    return () => {
      cancelled = true
    }
  }, [workspaceStatus, selectedWorkspace?.id, selectedProject?.id])

  useEffect(() => {
    const workspace = selectedWorkspace
    if (
      activePage !== 'account' ||
      workspaceStatus !== 'ready' ||
      !workspace ||
      !canManageWorkspace
    ) {
      setTeamMembers([])
      setTeamMembersWorkspaceId(null)
      setTeamMembersLoading(false)
      setTeamMembersError('')
      setTeamMembersMessage('')
      return
    }

    const workspaceId = workspace.id
    let cancelled = false
    setTeamMembers([])
    setTeamMembersWorkspaceId(workspaceId)
    setTeamMembersLoading(true)
    setTeamMembersError('')
    setTeamMembersMessage('')

    async function fetchTeamMembers() {
      try {
        const result = await invokeTeamManagement({
          action: 'list',
          organizationId: workspaceId,
        })
        if (cancelled) return
        setTeamMembers(result.members ?? [])
      } catch (error) {
        if (cancelled) return
        setTeamMembersError(
          error instanceof Error
            ? error.message
            : 'Could not load workspace members.',
        )
      } finally {
        if (!cancelled) setTeamMembersLoading(false)
      }
    }

    void fetchTeamMembers()
    return () => {
      cancelled = true
    }
  }, [
    activePage,
    workspaceStatus,
    selectedWorkspace?.id,
    canManageWorkspace,
    teamMembersReloadKey,
  ])

  useEffect(() => {
    const workspaceId = selectedWorkspace?.id
    if (!workspaceId) {
      setReadNotificationIds([])
      return
    }

    try {
      const stored = localStorage.getItem(`sitepulse.notifications.read.${workspaceId}`)
      const parsed: unknown = stored ? JSON.parse(stored) : []
      setReadNotificationIds(
        Array.isArray(parsed)
          ? parsed.filter((id): id is string => typeof id === 'string')
          : [],
      )
    } catch {
      setReadNotificationIds([])
    }
  }, [selectedWorkspace?.id])

  useEffect(() => {
    if (!isNotificationsOpen) return

    function closeOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && !notificationsRef.current?.contains(event.target)) {
        setIsNotificationsOpen(false)
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsNotificationsOpen(false)
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isNotificationsOpen])

  // Shows a brief skeleton on every page switch so navigation feels
  // deliberate, even though this app's data is already loaded in memory.
  function goToPage(page: Page) {
    setIsPageLoading(true)
    setActivePage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    window.setTimeout(() => setIsPageLoading(false), 900)
  }

  function markNotificationRead(notificationId: string) {
    const workspaceId = selectedWorkspace?.id
    if (!workspaceId) return

    const nextReadIds = Array.from(new Set([...readNotificationIds, notificationId]))
    setReadNotificationIds(nextReadIds)
    try {
      localStorage.setItem(
        `sitepulse.notifications.read.${workspaceId}`,
        JSON.stringify(nextReadIds),
      )
    } catch {
      // Read state still works for this app session if browser storage is unavailable.
    }
  }

  function markAllNotificationsRead(notificationIds: string[]) {
    const workspaceId = selectedWorkspace?.id
    if (!workspaceId) return

    const nextReadIds = Array.from(
      new Set([...readNotificationIds, ...notificationIds]),
    )
    setReadNotificationIds(nextReadIds)
    try {
      localStorage.setItem(
        `sitepulse.notifications.read.${workspaceId}`,
        JSON.stringify(nextReadIds),
      )
    } catch {
      // Read state still works for this app session if browser storage is unavailable.
    }
  }

  function openNotification(notification: AppNotification) {
    markNotificationRead(notification.id)
    setIsNotificationsOpen(false)
    if (notification.taskFilter) {
      setTaskDateFilter(notification.taskFilter)
    }
    const onPhone = window.matchMedia('(max-width: 1023px)').matches
    goToPage(notification.taskFilter && onPhone ? 'tasks' : notification.targetPage)
  }

  function openProject(project: Project) {
    setSelectedProject(project)
    setProjectProgressDraft(project.progress)
    setProjectProgressError('')
    setProjectProgressSaved(false)
    goToPage('project-details')
  }

  async function saveProjectProgress() {
    if (!canEditWork) return
    const workspace = selectedWorkspace
    const project = selectedProject

    if (!workspace || !project) {
      setProjectProgressError('Choose a workspace and project before updating progress.')
      return
    }

    if (!Number.isInteger(projectProgressDraft) || projectProgressDraft < 0 || projectProgressDraft > 100) {
      setProjectProgressError('Project progress must be a whole number from 0 to 100.')
      return
    }

    setProjectProgressError('')
    setProjectProgressSaved(false)
    setIsSavingProjectProgress(true)
    try {
      const savedProgress = await updateProjectProgress(
        workspace.id,
        project.id,
        projectProgressDraft,
      )

      setSelectedProject((current) =>
        current && current.id === project.id
          ? { ...current, progress: savedProgress }
          : current,
      )
      setProjects((current) =>
        current.map((item) =>
          item.id === project.id ? { ...item, progress: savedProgress } : item,
        ),
      )
      setProjectProgressDraft(savedProgress)
      setProjectProgressSaved(true)

      if (savedProgress >= 100 && project.progress < 100 && canEditTasks) {
        const openTasks = tasks.filter(
          (task) => task.projectId === project.id && task.status !== 'Complete',
        )
        if (
          openTasks.length > 0 &&
          window.confirm(
            `This project is now 100% complete. Mark its ${openTasks.length} open ${openTasks.length === 1 ? 'task' : 'tasks'} as complete too?`,
          )
        ) {
          const results = await Promise.allSettled(
            openTasks.map((task) => updateTaskStatus(task.id, 'complete')),
          )
          const updatedById = new Map<string, SupabaseTask>()
          results.forEach((result) => {
            if (result.status === 'fulfilled') updatedById.set(result.value.id, result.value)
          })
          setTasks((currentTasks) =>
            currentTasks.map((task) => {
              const updated = updatedById.get(task.id)
              return updated ? fromSupabaseTask(updated, task.projectName) : task
            }),
          )
          if (updatedById.size < openTasks.length) {
            setProjectProgressError(
              'Some tasks could not be marked complete. Check your connection and try again.',
            )
          }
        }
      }
    } catch (error) {
      setProjectProgressError(
        error instanceof Error
          ? error.message
          : 'Could not save project progress. Please try again.',
      )
    } finally {
      setIsSavingProjectProgress(false)
    }
  }

  function openTaskForm() {
    if (!canEditTasks) return
    setTaskError('')
    setTaskProjectId((activePage === 'today' || activePage === 'tasks' ? featuredProject?.id : selectedProject?.id ?? projects[0]?.id) ?? '')
    setTaskScheduledFor(localDateInputValue())
    setIsTaskOpen(true)
  }

  function openUpdateForm() {
    if (!canWriteSiteUpdates) return
    setSiteUpdateError('')
    setUpdateProjectId((activePage === 'today' || activePage === 'tasks' ? featuredProject?.id : selectedProject?.id ?? projects[0]?.id) ?? '')
    setUpdatePhotos([])
    setIsUpdateOpen(true)
  }

  async function advanceTaskStatus(taskToAdvance: Task) {
    if (!canEditTasks) return
    const nextStatus: TaskStatus =
      taskToAdvance.status === 'Planned'
        ? 'In progress'
        : taskToAdvance.status === 'In progress'
          ? 'Complete'
          : 'Planned'

    setTaskError('')

    try {
      const updatedTask = await updateTaskStatus(
        taskToAdvance.id,
        toSupabaseTaskStatus(nextStatus),
      )

      setTasks((currentTasks) =>
        currentTasks.map((task) =>
          task.id === updatedTask.id
            ? fromSupabaseTask(updatedTask, task.projectName)
            : task,
        ),
      )
    } catch (error) {
      setTaskError(
        error instanceof Error
          ? error.message
          : 'Could not update the task. Please try again.',
      )
    }
  }

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEditTasks) return
    setTaskError('')

    const title = taskTitle.trim()
    const description = taskDetail.trim()
    const taskProject = projects.find(
      (project) => project.id === taskProjectId,
    )
    const workspace = selectedWorkspace

    if (!title || !description || !taskProject || !workspace) {
      setTaskError('Enter the task details and choose a project.')
      return
    }

    setIsSavingTask(true)

    try {
      const savedTask = await createTask({
        organizationId: workspace.id,
        projectId: taskProject.id,
        title,
        description,
        scheduledFor: taskScheduledFor || null,
      })

      setTasks((currentTasks) => [
        fromSupabaseTask(savedTask, taskProject.name),
        ...currentTasks,
      ])
      setTaskTitle('')
      setTaskDetail('')
      setTaskScheduledFor('')
      setIsTaskOpen(false)
    } catch (error) {
      setTaskError(
        error instanceof Error
          ? error.message
          : 'Could not save the task. Please try again.',
      )
    } finally {
      setIsSavingTask(false)
    }
  }

  function openTaskEditor(task: Task) {
    if (!canEditTasks) return
    setTaskEditError('')
    setEditingTask(task)
    setEditTaskTitle(task.title)
    setEditTaskDescription(task.detail)
    setEditTaskScheduledFor(task.scheduledFor ?? '')
  }

  async function saveTaskEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEditTasks) return
    const taskToUpdate = editingTask
    const title = editTaskTitle.trim()
    const description = editTaskDescription.trim()

    if (!taskToUpdate) return
    if (!title || !description) {
      setTaskEditError('Enter a task title and notes before saving.')
      return
    }

    setTaskEditError('')
    setIsSavingTaskEdit(true)
    try {
      const updatedTask = await updateTaskDetails({
        taskId: taskToUpdate.id,
        title,
        description,
        scheduledFor: editTaskScheduledFor || null,
      })
      setTasks((currentTasks) =>
        currentTasks.map((task) =>
          task.id === updatedTask.id
            ? fromSupabaseTask(updatedTask, task.projectName)
            : task,
        ),
      )
      setEditingTask(null)
    } catch (error) {
      setTaskEditError(
        error instanceof Error
          ? error.message
          : 'Could not save the task changes. Please try again.',
      )
    } finally {
      setIsSavingTaskEdit(false)
    }
  }

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManageWorkspace) return
    setProjectFormError('')

    const name = projectName.trim()
    const location = projectLocation.trim()
    const workspace = selectedWorkspace

    if (!name || !workspace) {
      setProjectFormError(
        'Enter a project name and make sure a workspace is selected.',
      )
      return
    }

    setIsSavingProject(true)

    try {
      const newProject = await createProject(workspace.id, name, location)

      setProjects((currentProjects) => [newProject, ...currentProjects])
      setProjectProgressDraft(newProject.progress)
      setProjectProgressError('')
      setProjectProgressSaved(false)
      setProjectName('')
      setProjectLocation('')
      setIsProjectOpen(false)
      setSelectedProject(newProject)
      goToPage('project-details')
    } catch (error) {
      setProjectFormError(
        error instanceof Error
          ? error.message
          : 'Could not save the project. Please try again.',
      )
    } finally {
      setIsSavingProject(false)
    }
  }

  async function saveUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canWriteSiteUpdates) return
    setSiteUpdateError('')

    const body = updateText.trim()
    const updateProject = projects.find(
      (project) => project.id === updateProjectId,
    )
    const workspace = selectedWorkspace

    if (!body || !updateProject || !workspace) {
      setSiteUpdateError('Enter the update and choose a project.')
      return
    }

    setIsSavingUpdate(true)

    try {
      const photos: Blob[] = []
      for (const photo of updatePhotos) {
        photos.push(await compressImage(photo))
      }

      const savedUpdate = await createSiteUpdate({
        organizationId: workspace.id,
        projectId: updateProject.id,
        updateType,
        body,
        photos,
      })

      setUpdates((currentUpdates) => [
        fromSupabaseUpdate(savedUpdate, updateProject.name),
        ...currentUpdates,
      ])
      setUpdateText('')
      setUpdateType('progress')
      setUpdatePhotos([])
      setIsUpdateOpen(false)
    } catch (error) {
      const failure =
        error && typeof error === 'object'
          ? (error as { message?: unknown; error?: unknown })
          : null
      setSiteUpdateError(
        error instanceof Error
          ? error.message
          : typeof failure?.message === 'string'
            ? failure.message
            : typeof failure?.error === 'string'
              ? failure.error
              : 'Could not save the site update. Please try again.',
      )
    } finally {
      setIsSavingUpdate(false)
    }
  }

  async function assignSelectedCrewMember() {
    if (!canManageAssignments) return
    const workspace = selectedWorkspace
    const project = selectedProject
    const crewMemberId = crewAssignmentSelection

    if (!workspace || !project || !crewMemberId) {
      setAssignmentError('Choose a crew member before assigning.');
      return
    }

    setAssignmentError('')
    setIsAssigningCrew(true)
    try {
      await assignCrewMember(workspace.id, project.id, crewMemberId)
      const refreshedAssignments = await loadCrewAssignments(
        workspace.id,
        project.id,
      )
      setCrewAssignments(refreshedAssignments)
      setCrewAssignmentSelection('')
    } catch (error) {
      setAssignmentError(assignmentFailureMessage(error, 'crew member'))
    } finally {
      setIsAssigningCrew(false)
    }
  }

  async function assignSelectedEquipment() {
    if (!canManageAssignments) return
    const workspace = selectedWorkspace
    const project = selectedProject
    const equipmentId = equipmentAssignmentSelection

    if (!workspace || !project || !equipmentId) {
      setAssignmentError('Choose equipment before assigning.');
      return
    }

    setAssignmentError('')
    setIsAssigningEquipment(true)
    try {
      await assignEquipment(workspace.id, project.id, equipmentId)
      const refreshedAssignments = await loadEquipmentAssignments(
        workspace.id,
        project.id,
      )
      setEquipmentAssignments(refreshedAssignments)
      setEquipmentAssignmentSelection('')
    } catch (error) {
      setAssignmentError(assignmentFailureMessage(error, 'equipment item'))
    } finally {
      setIsAssigningEquipment(false)
    }
  }

  async function releaseCrewMemberAssignment(assignmentId: string) {
    if (!canManageAssignments) return
    setAssignmentError('')
    setReleasingAssignmentId(assignmentId)
    try {
      await releaseCrewAssignment(assignmentId)
      setCrewAssignments((current) =>
        current.map((assignment) =>
          assignment.id === assignmentId
            ? { ...assignment, released_on: new Date().toISOString() }
            : assignment,
        ),
      )
    } catch (error) {
      setAssignmentError(
        error instanceof Error ? error.message : 'Could not release the crew assignment.',
      )
    } finally {
      setReleasingAssignmentId(null)
    }
  }

  async function releaseEquipmentItemAssignment(assignmentId: string) {
    if (!canManageAssignments) return
    setAssignmentError('')
    setReleasingAssignmentId(assignmentId)
    try {
      await releaseEquipmentAssignment(assignmentId)
      setEquipmentAssignments((current) =>
        current.map((assignment) =>
          assignment.id === assignmentId
            ? { ...assignment, released_on: new Date().toISOString() }
            : assignment,
        ),
      )
    } catch (error) {
      setAssignmentError(
        error instanceof Error ? error.message : 'Could not release the equipment assignment.',
      )
    } finally {
      setReleasingAssignmentId(null)
    }
  }

  function openResourcesForm(tab: ResourceTab = 'crew') {
    setResourcesError('')
    setResourceTab(tab)
    setIsResourcesOpen(true)
  }

  async function saveCrewMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManageResources) return
    setResourcesError('')
    const workspace = selectedWorkspace

    if (!workspace) {
      setResourcesError('Select a workspace before adding crew.')
      return
    }

    setIsSavingResource(true)
    try {
      const member = await createCrewMember({
        organizationId: workspace.id,
        fullName: crewName,
        role: crewRole,
        phone: crewPhone,
      })
      setCrewMembers((current) => [member, ...current])
      setCrewName('')
      setCrewRole('')
      setCrewPhone('')
    } catch (error) {
      setResourcesError(
        error instanceof Error ? error.message : 'Could not save the crew member.',
      )
    } finally {
      setIsSavingResource(false)
    }
  }

  async function saveEquipmentRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManageResources) return
    setResourcesError('')
    const workspace = selectedWorkspace

    if (!workspace) {
      setResourcesError('Select a workspace before adding equipment.')
      return
    }

    setIsSavingResource(true)
    try {
      const item = await createEquipment({
        organizationId: workspace.id,
        name: equipmentName,
        equipmentType,
        assetTag: equipmentAssetTag,
      })
      setEquipment((current) => [item, ...current])
      setEquipmentName('')
      setEquipmentType('')
      setEquipmentAssetTag('')
    } catch (error) {
      setResourcesError(
        error instanceof Error ? error.message : 'Could not save equipment.',
      )
    } finally {
      setIsSavingResource(false)
    }
  }

  async function changeCrewStatus(member: CrewMember, status: CrewStatus) {
    if (!canManageResources) return
    setResourcesError('')
    try {
      const updated = await updateCrewMemberStatus(member.id, status)
      setCrewMembers((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      )
    } catch (error) {
      setResourcesError(
        error instanceof Error ? error.message : 'Could not update crew status.',
      )
    }
  }

  async function changeEquipmentStatus(
    item: EquipmentRecord,
    status: EquipmentStatus,
  ) {
    if (!canManageResources) return
    setResourcesError('')
    try {
      const updated = await updateEquipmentStatus(item.id, status)
      setEquipment((current) =>
        current.map((record) => (record.id === updated.id ? updated : record)),
      )
    } catch (error) {
      setResourcesError(
        error instanceof Error ? error.message : 'Could not update equipment status.',
      )
    }
  }

  async function removeCrewMember(member: CrewMember) {
    if (!canManageResources) return
    if (!window.confirm(`Delete ${member.full_name} from the crew roster?`)) return
    setResourcesError('')
    try {
      await deleteCrewMember(member.id)
      setCrewMembers((current) => current.filter((item) => item.id !== member.id))
    } catch (error) {
      setResourcesError(
        error instanceof Error ? error.message : 'Could not delete crew member.',
      )
    }
  }

  async function removeEquipment(item: EquipmentRecord) {
    if (!canManageResources) return
    if (!window.confirm(`Delete ${item.name} from the equipment register?`)) return
    setResourcesError('')
    try {
      await deleteEquipment(item.id)
      setEquipment((current) => current.filter((record) => record.id !== item.id))
    } catch (error) {
      setResourcesError(
        error instanceof Error ? error.message : 'Could not delete equipment.',
      )
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedName = profileName.trim()
    if (!trimmedName) {
      setProfileError('Please enter your name.')
      setProfileMessage('')
      return
    }

    setProfileError('')
    setProfileMessage('')
    setIsSavingProfile(true)
    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: trimmedName },
      })
      if (error) throw error
      setProfileName(trimmedName)
      setProfileMessage('Your profile has been saved.')
    } catch (error) {
      setProfileError(
        error instanceof Error ? error.message : 'Could not save your profile. Please try again.',
      )
    } finally {
      setIsSavingProfile(false)
    }
  }

  async function saveNewPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPasswordError('')
    setPasswordMessage('')

    if (newPassword.length < 8) {
      setPasswordError('Use at least 8 characters for your new password.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('The passwords do not match.')
      return
    }

    setIsSavingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      setNewPassword('')
      setConfirmNewPassword('')
      setPasswordMessage('Your password has been updated.')
    } catch (error) {
      setPasswordError(
        error instanceof Error ? error.message : 'Could not update your password. Please try again.',
      )
    } finally {
      setIsSavingPassword(false)
    }
  }

  async function inviteWorkspaceMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const workspace = selectedWorkspace
    const email = memberInviteEmail.trim().toLowerCase()

    setMemberInviteError('')
    setMemberInviteMessage('')

    if (!canManageWorkspace || !workspace) {
      setMemberInviteError('Only a workspace owner or admin can invite team members.')
      return
    }
    if (!email) {
      setMemberInviteError('Enter the team member’s email address.')
      return
    }
    if (!inviteRoles.includes(selectedInviteRole)) {
      setMemberInviteError('Choose a role you are allowed to assign.')
      return
    }

    setIsInvitingMember(true)
    try {
      const response = await invokeTeamManagement({
        action: 'invite',
        organizationId: workspace.id,
        email,
        role: selectedInviteRole,
      })

      setMemberInviteEmail('')
      setMemberInviteMessage(response.message ?? 'The invitation request completed.')
      setTeamMembersReloadKey((key) => key + 1)
    } catch (error) {
      setMemberInviteError(
        error instanceof Error
          ? error.message
          : 'Could not send the invitation. Please try again.',
      )
    } finally {
      setIsInvitingMember(false)
    }
  }

  async function changeTeamMemberRole(member: WorkspaceMember, nextRole: string) {
    const workspace = selectedWorkspace
    if (!workspace || !canManageTeamMember(member) || memberActionUserId) return

    const assignableRoles = currentRole === 'owner'
      ? ['admin', 'engineer', 'viewer']
      : ['engineer', 'viewer']
    if (!assignableRoles.includes(nextRole)) {
      setTeamMembersError('You are not allowed to assign that workspace role.')
      return
    }

    setMemberActionUserId(member.user_id)
    setTeamMembersError('')
    setTeamMembersMessage('')
    try {
      const result = await invokeTeamManagement({
        action: 'change_role',
        organizationId: workspace.id,
        memberUserId: member.user_id,
        role: nextRole,
      })
      setTeamMembers((current) =>
        current.map((item) =>
          item.user_id === member.user_id ? { ...item, role: nextRole } : item,
        ),
      )
      setTeamMembersMessage(result.message ?? 'Member role updated.')
    } catch (error) {
      setTeamMembersError(
        error instanceof Error
          ? error.message
          : 'Could not update this member’s role. Please try again.',
      )
    } finally {
      setMemberActionUserId(null)
    }
  }

  async function removeTeamMember(member: WorkspaceMember) {
    const workspace = selectedWorkspace
    if (!workspace || !canManageTeamMember(member) || memberActionUserId) return

    const label = member.display_name?.trim() || member.email || 'this member'
    if (!window.confirm(`Remove ${label} from ${workspace.name}? They will lose access to this workspace.`)) {
      return
    }

    setMemberActionUserId(member.user_id)
    setTeamMembersError('')
    setTeamMembersMessage('')
    try {
      const result = await invokeTeamManagement({
        action: 'remove',
        organizationId: workspace.id,
        memberUserId: member.user_id,
      })
      setTeamMembers((current) =>
        current.filter((item) => item.user_id !== member.user_id),
      )
      setTeamMembersMessage(result.message ?? 'Member removed from this workspace.')
    } catch (error) {
      setTeamMembersError(
        error instanceof Error
          ? error.message
          : 'Could not remove this member. Please try again.',
      )
    } finally {
      setMemberActionUserId(null)
    }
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

  async function retryLoadProjects() {
    const workspace = selectedWorkspace
    if (!workspace) return

    setProjectsStatus('loading')
    setProjectsError('')

    try {
      const loadedProjects = await loadProjects(workspace.id)
      setProjects(loadedProjects)
      setProjectsStatus('ready')
    } catch (error) {
      setProjectsError(
        error instanceof Error
          ? error.message
          : 'Could not load projects. Please try again.',
      )
      setProjectsStatus('error')
    }
  }

  async function installSitePulse() {
    if (!installPrompt) return

    try {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice
      if (choice.outcome === 'accepted') setIsAppInstalled(true)
      setInstallPrompt(null)
    } catch (error) {
      console.warn('SITEPULSE could not open the install prompt:', error)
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
    if (publicEntryView === 'landing') {
      return (
        <LandingPage
          onLogin={() => setPublicEntryView('sign-in')}
          onGetStarted={() => setPublicEntryView('sign-up')}
          onInstall={() => void installSitePulse()}
          installAvailable={Boolean(installPrompt)}
          isInstalled={isAppInstalled}
        />
      )
    }

    return (
      <AuthScreen
        key={publicEntryView}
        initialMode={publicEntryView}
        onContinueDemo={() => setAuthStatus('signed-in')}
        onBackToLanding={() => setPublicEntryView('landing')}
      />
    )
  }

  if (needsPassword || isRecovering) {
    return (
      <SetPassword
        onDone={() => {
          setNeedsPassword(false)
          setIsRecovering(false)
          window.history.replaceState(null, '', window.location.pathname)
        }}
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
          <h1 className="text-xl font-bold">Could not check your workspace</h1>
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
          <h1 className="text-xl font-bold">No workspace selected</h1>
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
  const todayForTasks = localDateInputValue()
  const currentTime = Date.now()
  const dueTaskNotifications: AppNotification[] = tasks
    .filter(
      (task) =>
        task.status !== 'Complete' &&
        Boolean(task.scheduledFor && task.scheduledFor <= todayForTasks),
    )
    .map((task): AppNotification => {
      const isOverdue = Boolean(task.scheduledFor && task.scheduledFor < todayForTasks)
      const scheduledDate = task.scheduledFor ?? todayForTasks
      return {
        id: `${isOverdue ? 'overdue' : 'today'}:${task.id}:${scheduledDate}`,
        title: `${isOverdue ? 'Overdue task' : 'Task due today'}: ${task.title}`,
        detail: `${task.projectName} · Planned ${formatScheduledTaskDate(scheduledDate)}`,
        when: isOverdue ? 'Needs attention' : 'Due today',
        targetPage: 'today',
        taskFilter: isOverdue ? 'overdue' : 'today',
      }
    })
  const recentUpdateNotifications: AppNotification[] = updates
    .filter((update) => {
      const createdAt = new Date(update.createdAt).getTime()
      return (
        Number.isFinite(createdAt) &&
        update.createdBy !== currentUserId &&
        currentTime - createdAt <= 24 * 60 * 60 * 1000 &&
        createdAt <= currentTime
      )
    })
    .sort((a, b) => {
      const aSafety = a.type === 'Safety note' ? 0 : 1
      const bSafety = b.type === 'Safety note' ? 0 : 1
      if (aSafety !== bSafety) return aSafety - bSafety
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
    .map((update): AppNotification => ({
      id: `site-update:${update.id}`,
      title: `${update.projectName} · ${update.type}`,
      detail: update.text,
      when: new Date(update.createdAt).toLocaleString(),
      targetPage: 'daily-log',
      taskFilter: null,
    }))
  const notificationItems = [
    ...dueTaskNotifications,
    ...recentUpdateNotifications,
  ].slice(0, 20)
  const unreadNotificationCount = notificationItems.filter(
    (notification) => !readNotificationIds.includes(notification.id),
  ).length
  // The dashboard shows only the featured project's work.
  const dashboardTasks = tasks.filter((task) => task.projectId === featuredProject?.id)
  const dashboardUpdates = updates.filter((update) => update.projectId === featuredProject?.id)
  const tasksTodayCount = dashboardTasks.filter(
    (task) => task.scheduledFor === todayForTasks && task.status !== 'Complete',
  ).length
  const recentActivity: ActivityItem[] = [
    ...dashboardUpdates.map((update): ActivityItem => ({
      id: update.id,
      kind: 'update',
      title: update.type === 'Progress' ? 'Site Update' : update.type,
      detail: update.text,
      at: update.createdAt,
    })),
    ...dashboardTasks.flatMap((task): ActivityItem[] =>
      task.createdAt
        ? [{ id: task.id, kind: 'task', title: 'Task Added', detail: task.title, at: task.createdAt }]
        : [],
    ),
  ]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 2)
  const initials =
    (profileName.trim() || accountEmail.split('@')[0])
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join('') || 'SP'

  const addActions: SheetAction[] = []
  if (canEditTasks && projects.length > 0) addActions.push({ label: 'New task', Icon: 'task', onSelect: openTaskForm })
  if (canWriteSiteUpdates && projects.length > 0) addActions.push({ label: 'Site update', Icon: 'update', onSelect: openUpdateForm })
  if (canManageWorkspace) {
    addActions.push({
      label: 'New project',
      Icon: 'project',
      onSelect: () => {
        setProjectFormError('')
        setIsProjectOpen(true)
      },
    })
  }
  const moreActions: SheetAction[] = [
    { label: 'Tasks', Icon: 'task', onSelect: () => goToPage('tasks') },
    { label: 'Crew & equipment', Icon: 'crew', onSelect: () => openResourcesForm('crew') },
    { label: 'Send feedback', Icon: 'feedback', onSelect: () => setFeedbackSignal((n) => n + 1) },
    { label: 'Account & settings', Icon: 'account', onSelect: () => goToPage('account') },
  ]

  const filteredTasks = dashboardTasks.filter((task) => {
    if (taskDateFilter === 'today') return task.scheduledFor === todayForTasks
    if (taskDateFilter === 'overdue') {
      return Boolean(
        task.scheduledFor &&
          task.scheduledFor < todayForTasks &&
          task.status !== 'Complete',
      )
    }
    if (taskDateFilter === 'upcoming') {
      return Boolean(
        task.scheduledFor &&
          task.scheduledFor > todayForTasks &&
          task.status !== 'Complete',
      )
    }
    if (taskDateFilter === 'unscheduled') {
      return !task.scheduledFor && task.status !== 'Complete'
    }
    return true
  })
  const taskDateFilterOptions: Array<{
    id: TaskDateFilter
    label: string
    count: number
  }> = [
    { id: 'all', label: 'All', count: dashboardTasks.length },
    {
      id: 'today',
      label: 'Today',
      count: dashboardTasks.filter((task) => task.scheduledFor === todayForTasks).length,
    },
    {
      id: 'overdue',
      label: 'Overdue',
      count: dashboardTasks.filter(
        (task) =>
          Boolean(task.scheduledFor && task.scheduledFor < todayForTasks) &&
          task.status !== 'Complete',
      ).length,
    },
    {
      id: 'upcoming',
      label: 'Upcoming',
      count: dashboardTasks.filter(
        (task) =>
          Boolean(task.scheduledFor && task.scheduledFor > todayForTasks) &&
          task.status !== 'Complete',
      ).length,
    },
    {
      id: 'unscheduled',
      label: 'Unscheduled',
      count: dashboardTasks.filter(
        (task) => !task.scheduledFor && task.status !== 'Complete',
      ).length,
    },
  ]

  // Maps the real page being shown to the closest matching skeleton layout.
  const skeletonPageFor: Record<Page, 'today' | 'projects' | 'daily-log' | 'reports' | 'tasks'> = {
    today: 'today',
    'project-details': 'today',
    projects: 'projects',
    'daily-log': 'daily-log',
    reports: 'reports',
    account: 'tasks',
    tasks: 'tasks',
  }

  return (
    <div className="min-h-screen bg-[#f3f6f8] pb-24 text-slate-900 max-lg:pb-40 lg:pb-8">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-white/10 bg-gradient-to-b from-[#061b20] via-[#071d22] to-[#041619] px-5 py-6 text-white lg:flex">
        <button
          type="button"
          onClick={() => goToPage('today')}
          className="mb-9 inline-flex items-center gap-2.5 text-left text-[21px] font-black tracking-tight"
        >
          <img src="/sitepulse-logo-mark.svg?v=2" alt="" className="h-9 w-9 rounded-xl bg-white p-1" />
          <span>SITE<span className="text-lime-400">PULSE</span></span>
        </button>
        <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-2">
          {([
            ['today', 'Dashboard', CalendarDays],
            ['projects', 'Projects', FolderOpen],
            ['reports', 'Reports', ClipboardList],
            ['daily-log', 'Daily log', FileText],
            ['account', 'Settings', UserRound],
          ] as const).map(([page, label, Icon]) => {
            const active = activePage === page || (page === 'projects' && activePage === 'project-details')
            return (
              <button
                key={page}
                type="button"
                onClick={() => goToPage(page)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-semibold transition ${active ? 'bg-[#62e600] text-[#09231b] shadow-[0_8px_22px_-10px_rgba(98,230,0,0.9)]' : 'text-slate-200 hover:bg-white/10 hover:text-white'}`}
              >
                <Icon size={19} />
                {label}
              </button>
            )
          })}
          <div className="my-3 border-t border-white/10" />
          <button
            type="button"
            onClick={() => goToPage('account')}
            className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            <ShieldCheck size={19} />
            Help &amp; Support
          </button>
        </nav>
        <button
          type="button"
          onClick={() => goToPage('account')}
          className="mt-7 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-left transition hover:bg-white/10"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
            <UserRound size={22} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold">{profileName.trim() || accountEmail.split('@')[0] || 'Workspace member'}</span>
            <span className="mt-0.5 block text-xs text-lime-300">{selectedWorkspace?.role ?? 'Member'}</span>
          </span>
        </button>
      </aside>

      <div className="lg:pl-60">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#04162e] text-white lg:static lg:border-0 lg:bg-transparent lg:text-slate-900">
        <div className="relative mx-auto flex h-16 max-w-[1500px] items-center justify-between px-4 lg:h-[72px] lg:px-8">
          <button
            type="button"
            onClick={() => goToPage('today')}
            className="inline-flex items-center gap-2 text-xl font-black tracking-tight lg:hidden"
          >
            <img src={emblem} alt="" className="h-10 w-10 object-contain" />
            <span className="h-9 w-px bg-white/30" />
            <span className="text-left leading-none">
              <span className="block text-xl">SITE<span className="text-[#8ce600]">PULSE</span></span>
              <span className="mt-1 block text-[7px] font-bold tracking-[0.2em]">BUILD. TRACK. DELIVER.</span>
            </span>
          </button>

          <nav className="hidden">
            {(
              [
                ['today', 'Today'],
                ['projects', 'Projects'],
                ['reports', 'Reports'],
                ['daily-log', 'Daily log'],
              ] as const
            ).map(([page, label]) => {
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
                      ? 'rounded-full bg-white/10 px-3 py-2 text-lime-300'
                      : 'rounded-full px-3 py-2 text-slate-300 hover:bg-white/5 hover:text-white'
                  }
                >
                  {label}
                </button>
              )
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2 sm:gap-4">
            <div aria-label="Today's date" className="hidden items-center gap-2 rounded-full bg-slate-200/70 px-3 py-2 text-sm text-slate-700 lg:flex">
              <CalendarDays size={17} className="text-emerald-700" />
              <span>{new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
            </div>
            <div ref={notificationsRef} className="relative">
              <button
                type="button"
                aria-label={
                  unreadNotificationCount > 0
                    ? `Notifications, ${unreadNotificationCount} unread`
                    : 'Notifications'
                }
                aria-haspopup="dialog"
                aria-expanded={isNotificationsOpen}
                onClick={() => setIsNotificationsOpen((open) => !open)}
                className="relative rounded-full p-2 text-slate-200 hover:bg-white/10 lg:text-slate-700 lg:hover:bg-slate-200/70"
              >
                <Bell size={20} />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-[#071c23] lg:ring-[#f3f6f8]">
                    {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                  </span>
                )}
              </button>

              {isNotificationsOpen && (
                <div
                  role="dialog"
                  aria-label="Notifications"
                  className="absolute right-0 top-full z-50 mt-3 max-h-[calc(100dvh-5rem)] w-[min(90vw,24rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
                >
                  <div className="flex flex-col gap-3 border-b border-slate-100 p-3 sm:flex-row sm:items-start sm:justify-between sm:p-4">
                    <div>
                      <h2 className="font-bold">Notifications</h2>
                      <p className="mt-1 text-xs text-slate-500">
                        {unreadNotificationCount > 0
                          ? `${unreadNotificationCount} unread on this device`
                          : 'You’re all caught up'}
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-2 sm:justify-start">
                      {unreadNotificationCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            markAllNotificationsRead(notificationItems.map((item) => item.id))
                          }
                          className="min-h-11 whitespace-nowrap rounded-lg px-2 py-2 text-xs font-semibold text-lime-800 hover:bg-lime-50"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Close notifications"
                        onClick={() => setIsNotificationsOpen(false)}
                        className="min-h-11 rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-100"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                  <div className="max-h-[calc(100dvh-12rem)] overflow-y-auto overscroll-contain p-2 sm:max-h-[60vh]">
                    {notificationItems.length === 0 ? (
                      <p className="p-5 text-center text-sm text-slate-500">
                        No current alerts. Overdue tasks, tasks due today, and recent site updates will appear here.
                      </p>
                    ) : (
                      notificationItems.map((notification) => {
                        const isRead = readNotificationIds.includes(notification.id)
                        return (
                          <button
                            key={notification.id}
                            type="button"
                            onClick={() => openNotification(notification)}
                            className={`min-h-11 w-full rounded-xl p-3 text-left transition hover:bg-slate-50 ${isRead ? 'opacity-70' : 'bg-lime-50/70'}`}
                          >
                            <span className="flex items-start gap-3">
                              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${isRead ? 'bg-slate-300' : 'bg-lime-500'}`} />
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold leading-5">
                                  {notification.title}
                                </span>
                                <span className="mt-1 block line-clamp-2 text-xs leading-5 text-slate-600">
                                  {notification.detail}
                                </span>
                                <span className="mt-1 block text-[11px] text-slate-400">
                                  {notification.when}{isRead ? ' · Read' : ' · Unread'}
                                </span>
                              </span>
                            </span>
                          </button>
                        )
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label="Open menu"
              title="Menu"
              onClick={() => {
                if (window.matchMedia('(max-width: 1023px)').matches) setIsMenuOpen(true)
                else goToPage('account')
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-slate-700 hover:bg-lime-300"
            >
              <span className="text-sm font-extrabold lg:hidden">{initials}</span>
              <UserRound size={19} className="hidden lg:block" />
            </button>
          </div>
        </div>
      </header>

      <div className={`mx-auto max-w-7xl px-4 pt-3 sm:pt-4 lg:block lg:px-8 lg:pt-4 ${(activePage === 'today' || activePage === 'daily-log') && isOnline && pendingCount === 0 ? 'hidden' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm">
            <Building2 size={15} className="text-lime-700" />
            {selectedWorkspace.name}
          </p>
          {!isOnline ? (
            <p className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900 sm:text-xs">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              <span className="sm:hidden">Offline</span>
              <span className="hidden sm:inline">Offline · showing saved data</span>
            </p>
          ) : pendingCount > 0 ? (
            <button type="button" onClick={() => void showPendingWork()} className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] font-semibold text-sky-900 sm:text-xs">
              <span className="h-2 w-2 animate-pulse rounded-full bg-sky-500" />
              Syncing {pendingCount} {pendingCount === 1 ? 'item' : 'items'}…
            </button>
          ) : (
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-800 sm:text-xs">
              <CheckCircle2 size={15} />
              <span className="sm:hidden">Synced</span>
              <span className="hidden sm:inline">Workspace data is synced</span>
            </p>
          )}
        </div>
      </div>

      {isPageLoading ? (
        <LoadingSkeleton page={skeletonPageFor[activePage]} />
      ) : activePage === 'today' || activePage === 'tasks' ? (
        <main className="mx-auto max-w-7xl px-4 py-5 sm:py-6 lg:px-8 lg:py-8">
          {activePage === 'today' && (
            <>
          <DashboardHome
            organizationId={selectedWorkspace.id}
            workspaceName={selectedWorkspace.name}
            greeting={timeGreeting()}
            firstName={profileName.trim().split(/\s+/)[0] ?? ''}
            projects={projects}
            project={featuredProject}
            projectsStatus={projectsStatus}
            projectsError={projectsError}
            tasksToday={tasksTodayCount}
            activity={recentActivity}
            lastUpdated={dashboardUpdates.map((update) => update.createdAt).sort().reverse()[0]}
            onChooseProject={chooseFeaturedProject}
            onOpenProject={openProject}
            onOpenProjects={() => goToPage('projects')}
            onOpenTasks={() => goToPage('tasks')}
            onViewAll={() => goToPage('daily-log')}
          />
          <section className="mb-6 hidden flex-wrap lg:flex items-end justify-between gap-x-4 gap-y-3 sm:mb-7">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-lime-800">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-500" />
                Workspace dashboard
              </p>
              <h1 className="text-[1.85rem] leading-tight font-bold tracking-tight text-[#101a2a] sm:text-4xl">
               {profileName.trim()
  ? `${timeGreeting()}, ${profileName.trim().split(/\s+/)[0]}`
  : timeGreeting()}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
                Here’s your site pulse for today. Review priorities and keep work moving.
              </p>
            </div>
            {canWriteSiteUpdates && (
              <button
                type="button"
                onClick={openUpdateForm}
                disabled={projects.length === 0}
                className="hidden shrink-0 items-center justify-center gap-2 rounded-xl bg-[#62e600] px-4 py-3 text-sm font-bold text-[#101a2a] shadow-[0_8px_22px_-12px_rgba(75,200,0,0.8)] transition hover:bg-lime-300 disabled:opacity-50 lg:inline-flex lg:px-5 lg:py-3.5"
              >
                <Plus size={18} />
                Add update
              </button>
            )}
          </section>

          

          <div className="mt-4 lg:mt-0">
          <GettingStarted
            workspaceId={selectedWorkspace.id}
            userId={currentUserId}
            role={selectedWorkspace.role}
            dataReady={projectsStatus === 'ready' && !resourcesLoading}
            hasProject={projects.length > 0}
            hasTask={tasks.length > 0}
            hasUpdate={updates.length > 0}
            hasResources={crewMembers.length > 0 || equipment.length > 0}
            refreshKey={guideTick}
            onAddProject={() => {
              setProjectFormError('')
              setIsProjectOpen(true)
            }}
            onAddTask={openTaskForm}
            onAddUpdate={openUpdateForm}
            onOpenResources={() => openResourcesForm('crew')}
            onOpenReports={() => goToPage('reports')}
          />
          </div>

          <section className="hidden items-stretch gap-4 sm:gap-5 lg:grid lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.85fr)]">
            <div
              style={{
                backgroundImage: "linear-gradient(90deg, rgba(4, 20, 26, 0.96) 0%, rgba(4, 20, 26, 0.82) 45%, rgba(4, 20, 26, 0.28) 100%), url('/sitepulse-project-hero.jpg')",
                backgroundSize: 'cover',
                backgroundPosition: 'center right',
              }}
              className="relative flex min-h-[245px] h-full flex-col overflow-hidden rounded-[24px] border border-white/10 bg-[#071a23] p-4 text-white shadow-[0_18px_40px_-28px_rgba(16,26,42,0.65)] sm:min-h-[260px] sm:p-7 lg:p-8"
            >
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06191c]/75 via-transparent to-[#0b1721]/10" />
              <div className="relative z-10 flex h-full flex-col justify-between">
                <div className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-300 sm:mb-6">
                  <MapPin size={17} className="text-lime-300" />
                  Featured project
                  {projects.length > 1 && (
                    <select
                      aria-label="Choose the featured project"
                      value={featuredProject?.id ?? ''}
                      onChange={(event) => chooseFeaturedProject(event.target.value)}
                      className="ml-auto max-w-[45%] rounded-lg border border-white/20 bg-[#101a2a] px-2 py-1.5 text-xs font-semibold normal-case tracking-normal text-white"
                    >
                      {projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {projectsStatus === 'loading' ? (
                  <div role="status" className="animate-pulse space-y-3 py-2">
                    <p className="text-sm font-medium text-slate-300">Loading workspace projects…</p>
                    <div className="h-8 w-3/4 rounded-lg bg-white/10" />
                    <div className="h-4 w-1/2 rounded-lg bg-white/10" />
                  </div>
                ) : projectsStatus === 'error' ? (
                  <div role="alert" className="rounded-2xl border border-red-200/20 bg-red-400/10 p-4">
                    <h2 className="font-bold">Could not load projects</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-300">
                      {projectsError || 'Please check your connection and try again.'}
                    </p>
                  </div>
                ) : projects.length > 0 ? (
                  <>
                    <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
                      <div className="min-w-0 flex-1">
                        <h2 className="max-w-xl break-words text-[1.4rem] leading-tight font-bold sm:text-3xl">
                          {featuredProject.name}
                        </h2>
                        <p className="mt-2 text-sm text-slate-300">
                          {featuredProject.location || 'Project location not added'}
                        </p>
                      </div>
                      <div className="w-full shrink-0 sm:w-36">
                        <div className="mb-2 flex justify-between text-xs sm:text-sm">
                          <span className="text-slate-300">
                            Project progress
                          </span>
                          <span className="font-bold text-lime-300">
                            {featuredProject.progress}%
                          </span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-white/15">
                          <div
                            className="h-full rounded-full bg-lime-400"
                            style={{ width: `${featuredProject.progress}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openProject(featuredProject)}
                      className="mt-6 inline-flex w-full items-center justify-between rounded-xl bg-[#62e600] px-5 py-3 font-bold text-slate-950 transition hover:bg-lime-300"
                    >
                      Open project <ChevronRight size={18} />
                    </button>
                  </>
                ) : (
                  <>
                    <h2 className="text-2xl font-bold sm:text-3xl">
                      No projects yet
                    </h2>
                    <p className="mt-2 text-sm text-slate-300">
                      Create a project to start planning work for this
                      workspace.
                    </p>
                    <button
                      type="button"
                      onClick={() => goToPage('projects')}
                      className="mt-6 inline-flex w-full items-center justify-between rounded-xl bg-[#62e600] px-5 py-3 font-bold text-slate-950 transition hover:bg-lime-300"
                    >
                      View projects <ChevronRight size={18} />
                    </button>
                  </>
                )}
              </div>
            </div>

            <aside className="overflow-hidden rounded-2xl border border-[#e4e9ed] bg-white shadow-[0_10px_30px_-24px_rgba(16,26,42,0.35)]">
              <div className="border-b border-[#e8ede4] px-5 py-4">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#75806e]">Workspace snapshot</p>
                <p className="mt-1 text-sm text-[#899181]">A quick view of today’s resources</p>
              </div>
              <div className="divide-y divide-[#edf0e8]">
                <div className="flex items-center gap-3 px-5 py-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e9f1d7] text-[#587322]">
                    <ClipboardList size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[#465344]">Tasks in this project</span>
                    <span className="mt-0.5 block text-xs text-[#899181]">planned, active, and completed</span>
                  </span>
                  <span className="text-2xl font-bold tracking-tight text-[#172721]">{dashboardTasks.length}</span>
                </div>

                <button
                  type="button"
                  onClick={() => openResourcesForm('crew')}
                  className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-[#f7f9f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#91a879]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e5eee3] text-[#45634c]">
                    <Users size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[#465344]">Active crew</span>
                    <span className="mt-0.5 block text-xs text-[#899181]">members · {canManageResources ? 'Manage' : 'View'}</span>
                  </span>
                  <span className="text-2xl font-bold tracking-tight text-[#172721]">{resourcesLoading ? '…' : activeCrewCount}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openResourcesForm('equipment')}
                  className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-[#f7f9f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#91a879]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e4efec] text-[#42675f]">
                    <Wrench size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[#465344]">Equipment register</span>
                    <span className="mt-0.5 block text-xs text-[#899181]">records · {canManageResources ? 'Manage' : 'View'}</span>
                  </span>
                  <span className="text-2xl font-bold tracking-tight text-[#172721]">{resourcesLoading ? '…' : equipmentCount}</span>
                </button>
              </div>
              {resourcesError && (
                <p role="alert" className="m-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {resourcesError}
                </p>
              )}
            </aside>
          </section>

            </>
          )}

          {activePage === 'tasks' && projects.length > 1 && (
            <select
              aria-label="Choose the project"
              value={featuredProject?.id ?? ''}
              onChange={(event) => chooseFeaturedProject(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold"
            >
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          )}

          <section className={`mt-5 gap-4 sm:mt-6 sm:gap-5 ${activePage === 'tasks' ? 'grid' : 'hidden lg:grid'}`}>
            <div className="overflow-hidden rounded-[24px] border border-[#dce4d9] bg-[#fffefb] p-4 shadow-[0_14px_32px_-28px_rgba(16,26,42,0.45)] sm:p-6 md:p-7">
              <div className="mb-4 flex flex-col justify-between gap-3 border-b border-[#e8ede4] pb-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#75806e]">
                    Work plan
                  </p>
                  <h2 className="mt-1 text-[1.35rem] font-bold tracking-tight text-[#172721] sm:text-2xl">Tasks</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#f1f4ed] px-3 py-2 text-xs font-semibold text-[#667264]">
                    {filteredTasks.length} of {dashboardTasks.length} tasks
                  </span>
                  {canEditTasks && (
                    <button
                      type="button"
                      onClick={openTaskForm}
                      disabled={projects.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#243e34] px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#2c5144] disabled:opacity-50 sm:px-4"
                    >
                      <Plus size={16} />
                      Add task
                    </button>
                  )}

                </div>
              </div>

              {taskError && (
                <p
                  role="alert"
                  className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
                >
                  {taskError}
                </p>
              )}

              <div
                role="group"
                aria-label="Filter tasks by planned date"
                className="mb-4 flex gap-2 overflow-x-auto pb-1"
              >
                {taskDateFilterOptions.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    aria-pressed={taskDateFilter === filter.id}
                    onClick={() => setTaskDateFilter(filter.id)}
                    className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold transition ${
                      taskDateFilter === filter.id
                        ? 'bg-[#314b3d] text-white shadow-sm'
                        : 'border border-[#e1e8dd] bg-[#f7f8f3] text-[#63705f] hover:bg-[#edf1e9]'
                    }`}
                  >
                    {filter.label} <span className="ml-1 opacity-75">{filter.count}</span>
                  </button>
                ))}
              </div>

              {filteredTasks.length === 0 ? (
                <p className="py-6 text-sm text-slate-500">
                  {dashboardTasks.length === 0
                    ? canEditTasks
                      ? 'No tasks in this project yet. Add a task to get started.'
                      : 'No tasks have been added to this project yet.'
                    : canEditTasks
                      ? `No ${taskDateFilter === 'all' ? '' : `${taskDateFilter} `}tasks here. Try another filter or add a task.`
                      : `No ${taskDateFilter === 'all' ? '' : `${taskDateFilter} `}tasks match this filter.`}
                </p>
              ) : (
                <div>
                  {filteredTasks.map((task) => {
                    const Icon = taskIcons[task.icon] ?? ClipboardList

                    return (
                      <div
                        key={task.id}
                        className="group flex items-center gap-2 border-b border-[#edf0e8] px-1 py-4 transition-colors last:border-0 hover:bg-[#f8faf5] sm:gap-4 sm:px-2"
                      >
                        <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#edf2e9] text-[#52684d] sm:flex">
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
                          <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                            <CalendarDays size={13} />
                            {task.scheduledFor
                              ? `Scheduled ${formatScheduledTaskDate(task.scheduledFor)}`
                              : 'No date scheduled'}
                          </p>
                        </div>
                        {canEditTasks && (
                          <button
                            type="button"
                            title="Edit task details"
                            aria-label={`Edit ${task.title}`}
                            onClick={() => openTaskEditor(task)}
                            className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                            <Pencil size={16} />
                          </button>
                        )}
                        {canEditTasks ? (
                          <button
                            type="button"
                            title="Click to change task status"
                            aria-label={`${task.title}: ${task.status}. Click to change status.`}
                            onClick={() => void advanceTaskStatus(task)}
                            className={`shrink-0 rounded-full px-2 py-1.5 text-[10px] font-semibold sm:px-3 sm:text-xs ${taskStatusStyle(task.status)}`}
                        >
                            {task.status}
                          </button>
                        ) : (
                          <span className={`shrink-0 rounded-full px-2 py-1.5 text-[10px] font-semibold sm:px-3 sm:text-xs ${taskStatusStyle(task.status)}`}>
                            {task.status}
                          </span>
                        )}
                        <ChevronRight
                          size={18}
                          className="hidden shrink-0 text-slate-400 sm:block"
                        />
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className={activePage === 'tasks' ? 'hidden' : 'space-y-5'}>
              <div className="rounded-2xl border border-[#dce4d9] bg-[#fffefb] p-4 shadow-sm sm:p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#75806e]">
                      Site records
                    </p>
                    <h2 className="mt-1 text-lg font-bold">Daily log</h2>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e4efec] text-[#42675f]">
                    <FileText size={20} />
                  </div>
                </div>

                {siteUpdateError && (
                  <p
                    role="alert"
                    className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
                  >
                    {siteUpdateError}
                  </p>
                )}

                {dashboardUpdates.length > 0 ? (
                  <div className="mt-4 space-y-3">
                    {dashboardUpdates.slice(0, 3).map((update) => (
                      <div key={update.id} className="rounded-xl border border-[#edf0e8] bg-[#f7f8f3] p-3.5">
                        <p className="text-xs font-semibold uppercase tracking-wide text-lime-800">
                          {update.projectName} · {update.type} ·{' '}
                          {new Date(update.createdAt).toLocaleString()}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-slate-700">
                          {update.text}
                        </p>
                        <PhotoGrid paths={update.photoPaths} />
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
                  Open daily log <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </section>
        </main>
      ) : activePage === 'projects' ? (
        <main className="mx-auto max-w-7xl px-4 py-5 sm:px-5 sm:py-7 lg:px-8 lg:py-10">
          <section className="mb-6 flex flex-col justify-between gap-4 sm:mb-7 sm:flex-row sm:items-end">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#75806e] sm:tracking-[0.2em]">
                {selectedWorkspace.name}
              </p>
              <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-[#172721] sm:text-4xl">
                Projects
              </h1>
              <p className="mt-2 text-sm leading-6 text-[#667264] sm:text-base">
                Manage your workspace projects and their progress.
              </p>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="inline-flex items-center gap-2 rounded-xl border border-[#dfe7d9] bg-[#fffefb] px-3 py-2.5 text-xs font-semibold text-[#586552] sm:px-4 sm:py-3 sm:text-sm">
                <FolderOpen size={18} />
                {projects.length} projects
              </span>
              {canManageWorkspace && (
                <button
                  type="button"
                  onClick={() => {
                    setProjectFormError('')
                    setIsProjectOpen(true)
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#101a2a] px-3 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 sm:px-4 sm:py-3"
                >
                  <Plus size={18} />
                  <span className="hidden sm:inline">Add project</span>
                  <span className="sm:hidden">Add</span>
                </button>
              )}
            </div>
          </section>

          {projectsStatus === 'loading' ? (
            <section className="grid gap-5 lg:grid-cols-2">
              {[1, 2].map((item) => (
                <div
                  key={item}
                  className="animate-pulse rounded-3xl border border-[#e1e7dc] bg-[#fffefb] p-5 shadow-sm sm:p-7"
                >
                  <div className="h-6 w-1/2 rounded bg-[#e4e9df]" />
                  <div className="mt-4 h-4 w-1/3 rounded bg-[#eef1e9]" />
                  <div className="mt-8 h-3 rounded bg-[#eef1e9]" />
                  <div className="mt-6 h-10 rounded bg-[#eef1e9]" />
                </div>
              ))}
            </section>
          ) : projectsStatus === 'error' ? (
            <section className="rounded-3xl border border-red-200 bg-[#fffefb] p-6 shadow-sm">
              <h2 className="font-bold">Could not load projects</h2>
              <p className="mt-2 break-words text-sm leading-6 text-red-700">
                {projectsError}
              </p>
              <button
                type="button"
                onClick={() => void retryLoadProjects()}
                className="mt-4 rounded-xl bg-[#101a2a] px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Try again
              </button>
            </section>
          ) : projects.length === 0 ? (
            <section className="rounded-3xl border border-dashed border-[#cbd6c5] bg-[#fffefb] p-6 text-center shadow-sm sm:p-10">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e9f1d7] text-[#587322] ring-1 ring-inset ring-[#dbe7ba]">
                <FolderOpen size={25} />
              </div>
              <h2 className="mt-5 text-xl font-bold">No projects yet</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
                Create the first project for this workspace. It will be available
                when you sign in again.
              </p>
              {canManageWorkspace && (
                <button
                  type="button"
                  onClick={() => setIsProjectOpen(true)}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300"
                >
                  <Plus size={18} />
                  Create first project
                </button>
              )}
            </section>
          ) : (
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
                    className="group w-full rounded-3xl border border-[#e1e7dc] bg-gradient-to-br from-[#fffefb] to-[#f0f5ec] p-4 text-left shadow-[0_12px_30px_-24px_rgba(16,26,42,0.4)] transition duration-200 hover:-translate-y-1 hover:border-[#9fb69d] hover:shadow-lg sm:p-7"
                  >
                    <span className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between sm:gap-4">
                      <span className="flex min-w-0 items-start gap-3 sm:gap-4">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e5eee3] text-[#45634c] ring-1 ring-inset ring-[#d8e5d5] sm:h-12 sm:w-12">
                          <MapPin size={22} />
                        </span>
                        <span className="min-w-0">
                          <span className="block break-words text-base font-bold leading-5 text-[#172721] sm:text-lg sm:leading-normal">
                            {project.name}
                          </span>
                          <span className="mt-1 block break-words text-sm leading-5 text-[#818978]">
                            {project.location || 'Location not added'}
                          </span>
                        </span>
                      </span>
                      <span
                        className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${project.statusColor}`}
                      >
                        {project.status}
                      </span>
                    </span>

                    <span className="mt-5 block sm:mt-6">
                      <span className="mb-2 flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-medium text-[#687463]">
                          Overall progress
                        </span>
                        <span className="font-bold text-[#172721]">
                          {project.progress}%
                        </span>
                      </span>
                      <span className="block h-2.5 overflow-hidden rounded-full bg-[#e8eee3]">
                        <span
                          className="block h-full rounded-full bg-[#93ad76]"
                          style={{ width: `${project.progress}%` }}
                        />
                      </span>
                    </span>

                    <span className="mt-4 flex flex-wrap gap-2 border-t border-[#e6ebe1] pt-4 text-xs text-[#657263] sm:mt-5 sm:gap-3 sm:pt-5 sm:text-sm">
                      <span className="inline-flex items-center gap-2 rounded-xl border border-[#e8eee4] bg-[#f4f6f0] px-2.5 py-1.5 sm:px-3 sm:py-2">
                        <ClipboardList size={16} />
                        {taskCount} tasks
                      </span>
                      <span className="inline-flex items-center gap-2 rounded-xl border border-[#e8eee4] bg-[#f4f6f0] px-2.5 py-1.5 sm:px-3 sm:py-2">
                        <Users size={16} />
                        {project.crew} crew
                      </span>
                    </span>
                    <span className="mt-3 block text-sm font-semibold text-[#55704a] sm:mt-4">
                      Open project details →
                    </span>
                  </button>
                )
              })}
            </section>
          )}
        </main>
      ) : activePage === 'project-details' && selectedProject ? (
        <>
          <ProjectDetails
            project={selectedProject}
            tasks={projectTasks}
            updates={projectUpdates}
            onBack={() => goToPage('projects')}
          />
          <section className="mx-auto max-w-7xl px-4 pb-5 sm:px-5 lg:px-8">
            <div className="rounded-3xl border border-[#e1e7dc] bg-[#fffefb] p-4 shadow-[0_10px_30px_-22px_rgba(16,26,42,0.4)] sm:p-7">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#60784f]">
                    Project progress
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-4">
                    <h2 className="text-xl font-bold">Percent complete</h2>
                    <span className="text-2xl font-black text-slate-900">
                      {selectedProject.progress}%
                    </span>
                  </div>
                  <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-lime-400 transition-all"
                      style={{ width: `${selectedProject.progress}%` }}
                    />
                  </div>
                </div>
                {canEditWork ? (
                  <div className="w-full sm:max-w-sm">
                    <label htmlFor="project-progress-slider" className="flex items-center justify-between text-sm font-semibold text-slate-700">
                      Update progress
                      <span>{projectProgressDraft}%</span>
                    </label>
                    <input
                      id="project-progress-slider"
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      value={projectProgressDraft}
                      onChange={(event) => {
                        setProjectProgressDraft(Number(event.target.value))
                        setProjectProgressSaved(false)
                      }}
                      className="mt-3 w-full accent-lime-500"
                    />
                    <button
                      type="button"
                      onClick={() => void saveProjectProgress()}
                      disabled={isSavingProjectProgress || projectProgressDraft === selectedProject.progress}
                      className="mt-3 w-full rounded-xl bg-[#101a2a] px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isSavingProjectProgress ? 'Saving progress…' : 'Save progress'}
                    </button>
                  </div>
                ) : (
                  <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                    Owners, admins, and engineers can change project progress.
                  </p>
                )}
              </div>
              {projectProgressError && (
                <p role="alert" className="mt-4 break-words rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  {projectProgressError}
                </p>
              )}
              {projectProgressSaved && (
                <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
                  Progress saved.
                </p>
              )}
            </div>
          </section>
          <section className="mx-auto max-w-7xl px-4 pb-8 sm:px-5 lg:px-8">
            <div className="rounded-3xl border border-[#e1e7dc] bg-[#fffefb] p-4 shadow-[0_10px_30px_-22px_rgba(16,26,42,0.4)] sm:p-7">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#60784f]">
                    Project resources
                  </p>
                  <h2 className="mt-1 text-xl font-bold leading-tight sm:text-2xl">Crew &amp; equipment assignments</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    Assign active crew and non-retired equipment to {selectedProject.name}. Release them when they are no longer assigned.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-[#e9f1d7] px-2.5 py-1.5 text-[11px] text-[#587322] sm:px-3 sm:py-2 sm:text-xs">
                    {crewAssignments.filter((assignment) => !assignment.released_on).length} crew assigned
                  </span>
                  <span className="rounded-full bg-[#e4efec] px-2.5 py-1.5 text-[11px] text-[#42675f] sm:px-3 sm:py-2 sm:text-xs">
                    {equipmentAssignments.filter((assignment) => !assignment.released_on).length} equipment assigned
                  </span>
                </div>
              </div>

              {assignmentError && (
                <p role="alert" className="mt-5 break-words rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  {assignmentError}
                </p>
              )}

              {assignmentsLoading ? (
                <div className="mt-6 animate-pulse space-y-3">
                  <div className="h-12 rounded-xl bg-slate-100" />
                  <div className="h-12 rounded-xl bg-slate-100" />
                </div>
              ) : (
                <div className="mt-6 grid gap-6 lg:grid-cols-2">
                  <div className="rounded-2xl border border-[#e2e9de] bg-[#fbfcf8] p-3.5 sm:p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#e9f1d7] text-[#587322] ring-1 ring-inset ring-[#dbe7ba]">
                        <UserPlus size={20} />
                      </div>
                      <div>
                        <h3 className="font-bold">Assign crew</h3>
                        <p className="text-xs leading-5 text-slate-500 sm:leading-normal">Active crew only. A person can be assigned to one project at a time.</p>
                      </div>
                    </div>
                    {canManageAssignments ? (
                      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                        <select
                          aria-label="Choose crew member to assign"
                          value={crewAssignmentSelection}
                          onChange={(event) => setCrewAssignmentSelection(event.target.value)}
                          className="min-w-0 flex-1 rounded-xl border border-[#d6dfd1] bg-[#fffefb] p-3 text-sm"
                        >
                          <option value="">Choose a crew member</option>
                          {crewMembers
                            .filter((member) => member.status === 'active' && !crewAssignments.some((assignment) => !assignment.released_on && assignment.crew_member_id === member.id))
                            .map((member) => (
                              <option key={member.id} value={member.id}>
                                {member.full_name} · {member.role}
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void assignSelectedCrewMember()}
                          disabled={!crewAssignmentSelection || isAssigningCrew}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#101a2a] px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 sm:w-auto"
                        >
                          <Plus size={17} />
                          {isAssigningCrew ? 'Assigning…' : 'Assign'}
                        </button>
                      </div>
                    ) : (
                      <p className="mt-4 rounded-xl border border-[#e8eee4] bg-[#f5f7f2] p-3 text-xs text-slate-600">Read-only: engineers, admins, and owners can change assignments.</p>
                    )}
                    <div className="mt-5 space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#75806e]">Currently assigned</p>
                      {crewAssignments.filter((assignment) => !assignment.released_on).length === 0 ? (
                        <p className="rounded-xl border border-[#e8eee4] bg-[#f5f7f2] p-3 text-sm text-slate-500">No crew currently assigned to this project.</p>
                      ) : crewAssignments.filter((assignment) => !assignment.released_on).map((assignment) => {
                        const member = crewMembers.find((item) => item.id === assignment.crew_member_id)
                        return (
                          <div key={assignment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e8eee4] bg-[#f5f7f2] p-3">
                            <div>
                              <p className="font-semibold">{member?.full_name ?? 'Crew member'}</p>
                              <p className="mt-0.5 text-xs text-slate-500">{member?.role ?? 'Roster record unavailable'} · Assigned {new Date(`${assignment.assigned_on}T00:00:00`).toLocaleDateString()}</p>
                            </div>
                            {canManageAssignments && (
                              <button
                                type="button"
                                onClick={() => void releaseCrewMemberAssignment(assignment.id)}
                                disabled={releasingAssignmentId === assignment.id}
                                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                              >
                                {releasingAssignmentId === assignment.id ? 'Releasing…' : 'Release'}
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#e2e9de] bg-[#fbfcf8] p-3.5 sm:p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#e4efec] text-[#42675f] ring-1 ring-inset ring-[#d5e5e0]">
                        <Wrench size={20} />
                      </div>
                      <div>
                        <h3 className="font-bold">Assign equipment</h3>
                        <p className="text-xs leading-5 text-slate-500 sm:leading-normal">Retired items are excluded. Equipment can be assigned to one project at a time.</p>
                      </div>
                    </div>
                    {canManageAssignments ? (
                      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                        <select
                          aria-label="Choose equipment to assign"
                          value={equipmentAssignmentSelection}
                          onChange={(event) => setEquipmentAssignmentSelection(event.target.value)}
                          className="min-w-0 flex-1 rounded-xl border border-[#d6dfd1] bg-[#fffefb] p-3 text-sm"
                        >
                          <option value="">Choose equipment</option>
                          {equipment
                            .filter((item) => item.status !== 'retired' && !equipmentAssignments.some((assignment) => !assignment.released_on && assignment.equipment_id === item.id))
                            .map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name} · {item.equipment_type}{item.asset_tag ? ` · ${item.asset_tag}` : ''}
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void assignSelectedEquipment()}
                          disabled={!equipmentAssignmentSelection || isAssigningEquipment}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#101a2a] px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 sm:w-auto"
                        >
                          <Plus size={17} />
                          {isAssigningEquipment ? 'Assigning…' : 'Assign'}
                        </button>
                      </div>
                    ) : (
                      <p className="mt-4 rounded-xl border border-[#e8eee4] bg-[#f5f7f2] p-3 text-xs text-slate-600">Read-only: engineers, admins, and owners can change assignments.</p>
                    )}
                    <div className="mt-5 space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#75806e]">Currently assigned</p>
                      {equipmentAssignments.filter((assignment) => !assignment.released_on).length === 0 ? (
                        <p className="rounded-xl border border-[#e8eee4] bg-[#f5f7f2] p-3 text-sm text-slate-500">No equipment currently assigned to this project.</p>
                      ) : equipmentAssignments.filter((assignment) => !assignment.released_on).map((assignment) => {
                        const item = equipment.find((record) => record.id === assignment.equipment_id)
                        return (
                          <div key={assignment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e8eee4] bg-[#f5f7f2] p-3">
                            <div>
                              <p className="font-semibold">{item?.name ?? 'Equipment item'}</p>
                              <p className="mt-0.5 text-xs text-slate-500">{item?.equipment_type ?? 'Register record unavailable'}{item?.asset_tag ? ` · ${item.asset_tag}` : ''} · Assigned {new Date(`${assignment.assigned_on}T00:00:00`).toLocaleDateString()}</p>
                            </div>
                            {canManageAssignments && (
                              <button
                                type="button"
                                onClick={() => void releaseEquipmentItemAssignment(assignment.id)}
                                disabled={releasingAssignmentId === assignment.id}
                                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                              >
                                {releasingAssignmentId === assignment.id ? 'Releasing…' : 'Release'}
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </>
      ) : activePage === 'daily-log' ? (
       <DailyLog
         updates={updates}
         workspaceName={selectedWorkspace.name}
         onSwitchWorkspace={
           workspaces.length > 1
             ? () => {
                 setSelectedWorkspace(null)
                 setWorkspaceStatus('choose')
               }
             : undefined
         }
       />
      ) : activePage === 'account' ? (
        <main className="mx-auto max-w-5xl px-4 py-5 sm:px-5 sm:py-7 lg:px-8 lg:py-10">
          <button
            type="button"
            onClick={() => goToPage('today')}
            className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-600 hover:bg-white hover:text-slate-950 sm:mb-6 sm:min-h-0"
          >
            <ChevronRight size={18} className="rotate-180" />
            Back to dashboard
          </button>

          <header className="mb-6 flex items-start gap-3 sm:mb-7 sm:items-center sm:gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-lime-100 text-lime-800 sm:h-14 sm:w-14">
              <UserRound size={22} className="sm:hidden" />
              <UserRound size={26} className="hidden sm:block" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-500">Your account</p>
              <h1 className="break-words text-xl font-bold sm:text-2xl">Account settings</h1>
              <p className="mt-1 text-sm leading-6 text-slate-500">Manage your profile, workspace access, and security.</p>
            </div>
          </header>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <UserRound size={19} />
                </span>
                <div>
                  <h2 className="font-bold">Profile</h2>
                  <p className="text-xs text-slate-500">Your personal account details</p>
                </div>
              </div>
              <form onSubmit={(event) => void saveProfile(event)} className="space-y-4">
                <label className="block text-sm font-semibold text-slate-700">
                  Display name
                  <input
                    value={profileName}
                    onChange={(event) => {
                      setProfileName(event.target.value)
                      setProfileMessage('')
                      setProfileError('')
                    }}
                    autoComplete="name"
                    maxLength={80}
                    placeholder="Your name"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
                  />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                  Email address
                  <input
                    value={accountEmail}
                    readOnly
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-normal text-slate-500"
                  />
                </label>
                {profileError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{profileError}</p>}
                {profileMessage && <p role="status" className="rounded-xl bg-lime-50 p-3 text-sm text-lime-800">{profileMessage}</p>}
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="min-h-11 w-full rounded-xl bg-[#101a2a] px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60 sm:min-h-0 sm:w-auto"
                >
                  {isSavingProfile ? 'Saving…' : 'Save profile'}
                </button>
              </form>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-100 text-lime-800">
                  <Building2 size={19} />
                </span>
                <div>
                  <h2 className="font-bold">Current workspace</h2>
                  <p className="text-xs text-slate-500">Your team and access level</p>
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Workspace name</p>
                <p className="mt-1.5 break-words font-semibold">{selectedWorkspace.name}</p>
                <p className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">Your role</p>
                <p className="mt-1.5 font-semibold capitalize">{selectedWorkspace.role}</p>
              </div>
              {workspaces.length > 1 && (
                <label className="mt-4 block text-sm font-semibold text-slate-700">
                  Switch workspace
                  <select
                    value={selectedWorkspace.id}
                    onChange={(event) => {
                      const nextWorkspace = workspaces.find((workspace) => workspace.id === event.target.value)
                      if (nextWorkspace) {
                        setSelectedWorkspace(nextWorkspace)
                        setSelectedProject(null)
                        setAccountError('')
                      }
                    }}
                    className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100 sm:min-h-0"
                  >
                    {workspaces.map((workspace) => (
                      <option key={workspace.id} value={workspace.id}>{workspace.name} · {workspace.role}</option>
                    ))}
                  </select>
                </label>
              )}
              {workspaces.length <= 1 && (
                <p className="mt-4 text-xs leading-5 text-slate-500">You currently have access to one workspace. Ask a workspace owner to invite you to another team.</p>
              )}
            </section>

            {canManageWorkspace && (
              <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-2">
                <div className="mb-5 flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-100 text-lime-800">
                    <UserPlus size={19} />
                  </span>
                  <div>
                    <h2 className="font-bold">Invite team members</h2>
                    <p className="text-xs text-slate-500">
                      Add a teammate to {selectedWorkspace.name} with the right access level.
                    </p>
                  </div>
                </div>
                <form
                  onSubmit={(event) => void inviteWorkspaceMember(event)}
                  className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px_auto] sm:items-end"
                >
                  <label className="block text-sm font-semibold text-slate-700">
                    Team member email
                    <input
                      type="email"
                      required
                      maxLength={254}
                      autoComplete="email"
                      value={memberInviteEmail}
                      onChange={(event) => {
                        setMemberInviteEmail(event.target.value)
                        setMemberInviteError('')
                        setMemberInviteMessage('')
                      }}
                      placeholder="name@company.com"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
                    />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    Workspace role
                    <select
                      value={selectedInviteRole}
                      onChange={(event) => {
                        setMemberInviteRole(event.target.value)
                        setMemberInviteError('')
                        setMemberInviteMessage('')
                      }}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
                    >
                      {inviteRoles.map((role) => (
                        <option key={role} value={role}>
                          {role.charAt(0).toUpperCase() + role.slice(1)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="submit"
                    disabled={isInvitingMember}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-lime-300 disabled:opacity-60 sm:min-h-0 sm:w-auto"
                  >
                    <UserPlus size={17} />
                    {isInvitingMember ? 'Sending…' : 'Invite member'}
                  </button>
                </form>
                <p className="mt-3 text-xs leading-5 text-slate-500">
                  New users receive an email invitation. Existing SITEPULSE accounts are added directly and should refresh the app. Owners may invite admins, engineers, or viewers; admins may invite engineers or viewers.
                </p>
                {memberInviteError && (
                  <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                    {memberInviteError}
                  </p>
                )}
                {memberInviteMessage && (
                  <p role="status" className="mt-4 rounded-xl bg-lime-50 p-3 text-sm text-lime-800">
                    {memberInviteMessage}
                  </p>
                )}
              </section>
            )}

            {canManageWorkspace && (
              <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-2">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                      <Users size={19} />
                    </span>
                    <div>
                      <h2 className="font-bold">Team members</h2>
                      <p className="text-xs text-slate-500">
                        {teamMembers.length} {teamMembers.length === 1 ? 'member' : 'members'} in {selectedWorkspace.name}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTeamMembersReloadKey((key) => key + 1)}
                    disabled={teamMembersLoading || Boolean(memberActionUserId)}
                    className="min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 sm:min-h-0 sm:w-auto"
                  >
                    {teamMembersLoading ? 'Refreshing…' : 'Refresh list'}
                  </button>
                </div>

                <p className="mb-4 text-xs leading-5 text-slate-500">
                  Owners can change or remove admins, engineers, and viewers. Admins can manage engineers and viewers only. The workspace owner is protected.
                </p>

                {teamMembersError && (
                  <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                    {teamMembersError}
                  </p>
                )}
                {teamMembersMessage && (
                  <p role="status" className="mb-4 rounded-xl bg-lime-50 p-3 text-sm text-lime-800">
                    {teamMembersMessage}
                  </p>
                )}

                {teamMembersLoading || teamMembersWorkspaceId !== selectedWorkspace.id ? (
                  <div className="animate-pulse space-y-3">
                    <div className="h-16 rounded-xl bg-slate-100" />
                    <div className="h-16 rounded-xl bg-slate-100" />
                  </div>
                ) : teamMembers.length === 0 && !teamMembersError ? (
                  <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                    No workspace members were returned. Refresh the list or check the team-management function setup.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {teamMembers.map((member) => {
                      const memberName = member.display_name?.trim() || member.email || 'Team member'
                      const mayManageThisMember = canManageTeamMember(member)
                      const isBusy = memberActionUserId === member.user_id
                      const assignableRoles = currentRole === 'owner'
                        ? ['admin', 'engineer', 'viewer']
                        : ['engineer', 'viewer']

                      return (
                        <div
                          key={member.user_id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 sm:p-4"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime-100 text-lime-800">
                              <UserRound size={18} />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">
                                {memberName}{member.email?.toLowerCase() === accountEmail.toLowerCase() ? ' (you)' : ''}
                              </p>
                              <p className="truncate text-sm text-slate-500">{member.email ?? 'Email unavailable'}</p>
                            </div>
                          </div>
                          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start">
                            {mayManageThisMember ? (
                              <select
                                aria-label={`Role for ${memberName}`}
                                value={member.role}
                                disabled={Boolean(memberActionUserId)}
                                onChange={(event) => void changeTeamMemberRole(member, event.target.value)}
                                className="min-h-11 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold capitalize disabled:opacity-60 sm:min-h-0"
                              >
                                {assignableRoles.map((role) => (
                                  <option key={role} value={role}>{role}</option>
                                ))}
                              </select>
                            ) : (
                              <span className={`rounded-lg px-3 py-2 text-sm font-semibold capitalize ${member.role === 'owner' ? 'bg-lime-100 text-lime-800' : 'bg-slate-100 text-slate-600'}`}>
                                {member.role}
                              </span>
                            )}
                            {mayManageThisMember && (
                              <button
                                type="button"
                                aria-label={`Remove ${memberName} from workspace`}
                                title="Remove from workspace"
                                disabled={Boolean(memberActionUserId)}
                                onClick={() => void removeTeamMember(member)}
                                className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                              >
                                {isBusy ? <span className="px-1 text-xs">…</span> : <Trash2 size={17} />}
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            )}

            <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <ShieldCheck size={19} />
                </span>
                <div>
                  <h2 className="font-bold">Security</h2>
                  <p className="text-xs text-slate-500">Change the password for this account</p>
                </div>
              </div>
              <form onSubmit={(event) => void saveNewPassword(event)} className="space-y-4">
                <label className="block text-sm font-semibold text-slate-700">
                  New password
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(event) => {
                      setNewPassword(event.target.value)
                      setPasswordMessage('')
                      setPasswordError('')
                    }}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
                  />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                  Confirm new password
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(event) => {
                      setConfirmNewPassword(event.target.value)
                      setPasswordMessage('')
                      setPasswordError('')
                    }}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
                  />
                </label>
                {passwordError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{passwordError}</p>}
                {passwordMessage && <p role="status" className="rounded-xl bg-lime-50 p-3 text-sm text-lime-800">{passwordMessage}</p>}
                <button
                  type="submit"
                  disabled={isSavingPassword}
                  className="min-h-11 w-full rounded-xl bg-[#101a2a] px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60 sm:min-h-0 sm:w-auto"
                >
                  {isSavingPassword ? 'Updating…' : 'Update password'}
                </button>
              </form>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                  <FileText size={19} />
                </span>
                <div>
                  <h2 className="font-bold">Help & app information</h2>
                  <p className="text-xs text-slate-500">A little guidance for your team</p>
                </div>
              </div>
              <p className="text-sm leading-6 text-slate-600">
                Need help with workspace access, projects, or site records? Contact your workspace owner or administrator.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (currentUserId) {
                    resetGuide(selectedWorkspace.id, currentUserId)
                    setGuideTick((n) => n + 1)
                  }
                  goToPage('today')
                }}
                className="mt-3 min-h-11 text-sm font-semibold text-[#446108] underline decoration-lime-400 underline-offset-4 hover:text-slate-900"
              >
                Show the getting started guide again
              </button>
              <div className="mt-4 rounded-2xl bg-slate-50 p-4">
                <p className="font-semibold">About SITEPULSE</p>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Daily planning and site records for civil engineering teams.
                </p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
                  <a href="/privacy-policy.html" target="_blank" rel="noreferrer" className="text-[#446108] underline decoration-lime-400 underline-offset-4 hover:text-slate-900">
                    Privacy Policy
                  </a>
                  <a href="/terms-and-conditions.html" target="_blank" rel="noreferrer" className="text-[#446108] underline decoration-lime-400 underline-offset-4 hover:text-slate-900">
                    Terms and Conditions
                  </a>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-red-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-2">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-bold text-slate-900">Sign out</h2>
                  <p className="mt-1 text-sm text-slate-500">Sign out of SITEPULSE on this device.</p>
                </div>
                {!isSignOutConfirming ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountError('')
                      setIsSignOutConfirming(true)
                    }}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 font-bold text-red-700 hover:bg-red-50 sm:min-h-0 sm:w-auto"
                  >
                    <Power size={18} />
                    Sign out
                  </button>
                ) : (
                  <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                    <span className="mr-1 text-sm font-medium text-slate-600">Are you sure?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSignOutConfirming(false)
                        setAccountError('')
                      }}
                      disabled={isSigningOut}
                      className="min-h-11 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 sm:min-h-0 sm:w-auto"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      disabled={isSigningOut}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60 sm:min-h-0 sm:w-auto"
                    >
                      <Power size={17} />
                      {isSigningOut ? 'Signing out…' : 'Yes, sign out'}
                    </button>
                  </div>
                )}
              </div>
              {accountError && (
                <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  {accountError}
                </p>
              )}
            </section>
          </div>
        </main>
      ) : (
        <Reports
  tasks={tasks}
  projects={projects}
  updates={updates}
  workspaceName={selectedWorkspace.name}
  preparedBy={profileName.trim() || accountEmail}
  onOpenDailyLog={() => goToPage('daily-log')}
crewMembers={crewMembers}
  onReportShared={() => {
    if (currentUserId) {
      markReportShared(selectedWorkspace.id, currentUserId)
      setGuideTick((n) => n + 1)
    }
  }}
equipment={equipment}
/>
      )}

      </div>

      <AiAssistant raised={activePage === 'reports'} key={selectedWorkspace.id} organizationId={selectedWorkspace.id} projects={projects} />

      <FeedbackButton
        openSignal={feedbackSignal}
        page={activePage}
        role={selectedWorkspace.role}
        workspaceName={selectedWorkspace.name}
        isOnline={isOnline}
      />

      <BottomNav
        active={
          activePage === 'today' ? 'today'
            : activePage === 'projects' || activePage === 'project-details' ? 'projects'
              : activePage === 'reports' ? 'reports'
                : activePage === 'daily-log' ? 'daily-log'
                  : null
        }
        menuOpen={isMenuOpen}
        onCloseMenu={() => setIsMenuOpen(false)}
        addActions={addActions}
        moreActions={moreActions}
        onNavigate={goToPage}
      />

      {isResourcesOpen && (
        <div
          className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-3 sm:items-center sm:p-4"
          onClick={() => !isSavingResource && setIsResourcesOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="resources-title"
            className="max-h-[calc(100dvh-1.5rem)] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:max-h-[90vh] sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
              <div>
                <p className="max-w-[60vw] truncate text-xs font-bold uppercase tracking-wide text-lime-800 sm:max-w-none">
                  {selectedWorkspace.name}
                </p>
                <h2 id="resources-title" className="mt-1 text-lg font-bold sm:text-xl">
                  Crew & equipment
                </h2>
              </div>
              <button
                type="button"
                disabled={isSavingResource}
                onClick={() => setIsResourcesOpen(false)}
                className="min-h-11 shrink-0 rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1 sm:mb-5">
              <button
                type="button"
                onClick={() => { setResourceTab('crew'); setResourcesError('') }}
                className={`min-h-11 rounded-lg px-2 py-2 text-sm font-semibold sm:px-3 ${resourceTab === 'crew' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                Crew ({crewMembers.length})
              </button>
              <button
                type="button"
                onClick={() => { setResourceTab('equipment'); setResourcesError('') }}
                className={`min-h-11 rounded-lg px-2 py-2 text-sm font-semibold sm:px-3 ${resourceTab === 'equipment' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
              >
                Equipment ({equipment.length})
              </button>
            </div>

            {resourcesError && (
              <p role="alert" className="mb-4 break-words rounded-xl bg-red-50 p-3 text-sm text-red-700">
                {resourcesError}
              </p>
            )}

            {resourcesLoading ? (
              <div className="animate-pulse space-y-3 py-4">
                <div className="h-11 rounded-xl bg-slate-100" />
                <div className="h-11 rounded-xl bg-slate-100" />
              </div>
            ) : resourceTab === 'crew' ? (
              <>
                {canManageResources ? (
                  <form onSubmit={saveCrewMember} className="space-y-4">
                    <label className="block text-sm font-medium">
                      Full name
                      <input required maxLength={160} value={crewName} onChange={(event) => setCrewName(event.target.value)} placeholder="e.g. Amina Otieno" className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm" />
                    </label>
                    <label className="block text-sm font-medium">
                      Role
                      <input required maxLength={100} value={crewRole} onChange={(event) => setCrewRole(event.target.value)} placeholder="e.g. Site supervisor" className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm" />
                    </label>
                    <label className="block text-sm font-medium">
                      Phone (optional)
                      <input type="tel" value={crewPhone} onChange={(event) => setCrewPhone(event.target.value)} placeholder="Phone number" className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm" />
                    </label>
                    <button type="submit" disabled={isSavingResource} className="min-h-11 w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300 disabled:opacity-60">
                      {isSavingResource ? 'Saving…' : 'Add crew member'}
                    </button>
                  </form>
                ) : (
                  <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Read-only roster. Only workspace owners and admins can manage crew records.</p>
                )}
                <div className="mt-6 space-y-3">
                  {crewMembers.length === 0 ? (
                    <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                      {canManageResources
                        ? 'No crew members yet. Add the first member above.'
                        : 'No crew members have been added to this workspace yet.'}
                    </p>
                  ) : crewMembers.map((member) => (
                    <div key={member.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{member.full_name}</p>
                        <p className="mt-1 text-sm text-slate-500">{member.role}{member.phone ? ` · ${member.phone}` : ''}</p>
                      </div>
                      <div className="flex w-full items-center gap-2 sm:w-auto">
                        {canManageResources ? (
                          <>
                            <select aria-label={`Status for ${member.full_name}`} value={member.status} onChange={(event) => void changeCrewStatus(member, event.target.value as CrewStatus)} className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm sm:flex-initial">
                              <option value="active">Active</option>
                              <option value="inactive">Inactive</option>
                            </select>
                            <button type="button" aria-label={`Delete ${member.full_name}`} onClick={() => void removeCrewMember(member)} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={17} /></button>
                          </>
                        ) : (
                          <span className="rounded-lg bg-slate-100 px-2 py-2 text-xs font-semibold capitalize text-slate-600">{member.status}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                {canManageResources ? (
                  <form onSubmit={saveEquipmentRecord} className="space-y-4">
                    <label className="block text-sm font-medium">
                      Equipment name
                      <input required maxLength={160} value={equipmentName} onChange={(event) => setEquipmentName(event.target.value)} placeholder="e.g. Excavator" className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm" />
                    </label>
                    <label className="block text-sm font-medium">
                      Type
                      <input required maxLength={100} value={equipmentType} onChange={(event) => setEquipmentType(event.target.value)} placeholder="e.g. Earthmoving" className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm" />
                    </label>
                    <label className="block text-sm font-medium">
                      Asset tag (optional)
                      <input value={equipmentAssetTag} onChange={(event) => setEquipmentAssetTag(event.target.value)} placeholder="e.g. EX-014" className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm" />
                    </label>
                    <button type="submit" disabled={isSavingResource} className="min-h-11 w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300 disabled:opacity-60">
                      {isSavingResource ? 'Saving…' : 'Add equipment'}
                    </button>
                  </form>
                ) : (
                  <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Read-only register. Only workspace owners and admins can manage equipment.</p>
                )}
                <div className="mt-6 space-y-3">
                  {equipment.length === 0 ? (
                    <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                      {canManageResources
                        ? 'No equipment records yet. Add the first item above.'
                        : 'No equipment records have been added to this workspace yet.'}
                    </p>
                  ) : equipment.map((item) => (
                    <div key={item.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{item.name}</p>
                        <p className="mt-1 text-sm text-slate-500">{item.equipment_type}{item.asset_tag ? ` · ${item.asset_tag}` : ''}</p>
                      </div>
                      <div className="flex w-full items-center gap-2 sm:w-auto">
                        {canManageResources ? (
                          <>
                            <select aria-label={`Status for ${item.name}`} value={item.status} onChange={(event) => void changeEquipmentStatus(item, event.target.value as EquipmentStatus)} className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm sm:flex-initial">
                              <option value="available">Available</option>
                              <option value="in_use">In use</option>
                              <option value="maintenance">Maintenance</option>
                              <option value="retired">Retired</option>
                            </select>
                            <button type="button" aria-label={`Delete ${item.name}`} onClick={() => void removeEquipment(item)} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={17} /></button>
                          </>
                        ) : (
                          <span className="rounded-lg bg-slate-100 px-2 py-2 text-xs font-semibold capitalize text-slate-600">{item.status.replace('_', ' ')}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {editingTask && (
        <div
          className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-3 sm:items-center sm:p-4"
          onClick={() => !isSavingTaskEdit && setEditingTask(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-edit-title"
            className="max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:max-h-[90vh] sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3 sm:mb-5 sm:gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-lime-800">
                  Work plan
                </p>
                <h2 id="task-edit-title" className="mt-1 text-lg font-bold sm:text-xl">
                  Edit task
                </h2>
                <p className="mt-1 text-sm text-slate-600">Update the task details or adjust its planned date.</p>
              </div>
              <button
                type="button"
                disabled={isSavingTaskEdit}
                onClick={() => setEditingTask(null)}
                className="min-h-11 shrink-0 rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                Close
              </button>
            </div>

            <form onSubmit={saveTaskEdit} className="space-y-4">
              <label className="block text-sm font-medium">
                Task name
                <input
                  required
                  maxLength={200}
                  value={editTaskTitle}
                  onChange={(event) => setEditTaskTitle(event.target.value)}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm"
                />
              </label>
              <label className="block text-sm font-medium">
                Location or notes
                <textarea
                  required
                  rows={3}
                  maxLength={2000}
                  value={editTaskDescription}
                  onChange={(event) => setEditTaskDescription(event.target.value)}
                  className="mt-2 min-h-24 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm"
                />
              </label>
              <label className="block text-sm font-medium">
                Planned date (optional)
                <input
                  type="date"
                  value={editTaskScheduledFor}
                  onChange={(event) => setEditTaskScheduledFor(event.target.value)}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm"
                />
              </label>
              <button
                type="button"
                onClick={() => setEditTaskScheduledFor('')}
                disabled={isSavingTaskEdit || !editTaskScheduledFor}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Clear planned date
              </button>
              {taskEditError && (
                <p role="alert" className="break-words rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  {taskEditError}
                </p>
              )}
              <button
                type="submit"
                disabled={isSavingTaskEdit}
                className="min-h-11 w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300 disabled:opacity-60"
              >
                {isSavingTaskEdit ? 'Saving changes…' : 'Save changes'}
              </button>
            </form>
          </div>
        </div>
      )}

      {isTaskOpen && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3 sm:p-4"
          onClick={() => !isSavingTask && setIsTaskOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-form-title"
            className="max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:max-h-[90vh] sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
              <h2 id="task-form-title" className="min-w-0 text-lg font-bold sm:text-xl">
                Add a task
              </h2>
              <button
                type="button"
                disabled={isSavingTask}
                onClick={() => setIsTaskOpen(false)}
                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                Close
              </button>
            </div>

            {projects.length === 0 ? (
              <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                Create a project first.
              </p>
            ) : (
              <form onSubmit={saveTask} className="space-y-4">
                <label className="block text-sm font-medium">
                  Project
                  <select
                    required
                    value={taskProjectId}
                    onChange={(event) => setTaskProjectId(event.target.value)}
                    className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal text-base sm:text-sm"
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
                    className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm"
                  />
                </label>
                <label className="block text-sm font-medium">
                  Location or notes
                  <input
                    required
                    value={taskDetail}
                    onChange={(event) => setTaskDetail(event.target.value)}
                    placeholder="e.g. Section A · Chainage 0+500"
                    className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm"
                  />
                </label>
                <label className="block text-sm font-medium">
                  Planned date (optional)
                  <input
                    type="date"
                    value={taskScheduledFor}
                    onChange={(event) => setTaskScheduledFor(event.target.value)}
                    className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm"
                  />
                  <span className="mt-1 block text-xs font-normal leading-5 text-slate-500">
                    Defaults to today. Clear the date if this task is not scheduled yet.
                  </span>
                </label>

                {taskError && (
                  <p
                    role="alert"
                    className="break-words rounded-xl bg-red-50 p-3 text-sm text-red-700"
                  >
                    {taskError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSavingTask}
                  className="min-h-11 w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300 disabled:opacity-60"
                >
                  {isSavingTask ? 'Saving task…' : 'Save task'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {isProjectOpen && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3 sm:p-4"
          onClick={() => !isSavingProject && setIsProjectOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-form-title"
            className="max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:max-h-[90vh] sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
              <h2 id="project-form-title" className="min-w-0 text-lg font-bold sm:text-xl">
                Add a project
              </h2>
              <button
                type="button"
                disabled={isSavingProject}
                onClick={() => setIsProjectOpen(false)}
                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                Close
              </button>
            </div>
            <form onSubmit={saveProject} className="space-y-4">
              <label className="block text-sm font-medium">
                Project name
                <input
                  required
                  maxLength={160}
                  value={projectName}
                  onChange={(event) => setProjectName(event.target.value)}
                  placeholder="e.g. East Road Drainage"
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm"
                />
              </label>
              <label className="block text-sm font-medium">
                Location or section
                <input
                  value={projectLocation}
                  onChange={(event) => setProjectLocation(event.target.value)}
                  placeholder="e.g. Section A · Chainage 0+500"
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 p-3 font-normal text-base sm:text-sm"
                />
              </label>
              {projectFormError && (
                <p
                  role="alert"
                  className="break-words rounded-xl bg-red-50 p-3 text-sm text-red-700"
                >
                  {projectFormError}
                </p>
              )}
              <button
                type="submit"
                disabled={isSavingProject}
                className="min-h-11 w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300 disabled:opacity-60"
              >
                {isSavingProject ? 'Saving…' : 'Create project'}
              </button>
            </form>
          </div>
        </div>
      )}

      {isUpdateOpen && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3 sm:p-4"
          onClick={() => !isSavingUpdate && setIsUpdateOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="update-title"
            className="max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:max-h-[90vh] sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
              <h2 id="update-title" className="min-w-0 text-lg font-bold sm:text-xl">
                Add a site update
              </h2>
              <button
                type="button"
                disabled={isSavingUpdate}
                onClick={() => setIsUpdateOpen(false)}
                className="min-h-11 shrink-0 rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-100 disabled:opacity-50 sm:min-h-0"
              >
                Close
              </button>
            </div>

            {projects.length === 0 ? (
              <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                Create a project first.
              </p>
            ) : (
              <form onSubmit={saveUpdate} className="space-y-4">
                <label className="block text-sm font-medium">
                  Project
                  <select
                    required
                    value={updateProjectId}
                    onChange={(event) => setUpdateProjectId(event.target.value)}
                    className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal text-base sm:text-sm"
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
                    className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal leading-6 text-base sm:text-sm"
                  />
                </label>
                <AiImprove text={updateText} onAccept={setUpdateText} />
                <label className="block text-sm font-medium">
                  Type
                  <select
                    value={updateType}
                    onChange={(event) => setUpdateType(event.target.value)}
                    className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal text-base sm:text-sm"
                  >
                    <option value="progress">Progress</option>
                    <option value="delay_or_issue">Delay or issue</option>
                    <option value="safety_note">Safety note</option>
                  </select>
                </label>

                

               

                <PhotoPicker
                  photos={updatePhotos}
                  onChange={setUpdatePhotos}
                  max={MAX_PHOTOS_PER_UPDATE}
                  disabled={isSavingUpdate}
                />

                {siteUpdateError && (
                  <p
                    role="alert"
                    className="break-words rounded-xl bg-red-50 p-3 text-sm text-red-700"
                  >
                    {siteUpdateError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSavingUpdate}
                  className="min-h-11 w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300 disabled:opacity-60"
                >
                  {isSavingUpdate ? 'Saving update…' : 'Save update'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default App
