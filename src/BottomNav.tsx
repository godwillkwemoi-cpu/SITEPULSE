import { useState } from 'react'
import { BarChart3, Camera, CheckSquare, ClipboardCheck, FileText, FolderOpen, HardHat, House, MessageSquare, Plus, Package, UserRound, X, type LucideIcon } from 'lucide-react'

export type SheetAction = { label: string; Icon: keyof typeof sheetIcons; onSelect: () => void }

const sheetIcons = {
  camera: Camera,
  materials: Package,
  task: CheckSquare,
  update: FileText,
  project: FolderOpen,
  crew: HardHat,
  attendance: ClipboardCheck,
  feedback: MessageSquare,
  account: UserRound,
}

type Tab = 'today' | 'projects' | 'reports' | 'daily-log'

type Props = {
  active: Tab | null
  menuOpen: boolean
  onCloseMenu: () => void
  addActions: SheetAction[]
  moreActions: SheetAction[]
  onNavigate: (page: Tab) => void
}

export default function BottomNav({ active, menuOpen, onCloseMenu, addActions, moreActions, onNavigate }: Props) {
  const [isAdding, setIsAdding] = useState(false)
  // The menu is opened by the initials button in the top bar.
  const sheet = menuOpen ? 'more' : isAdding ? 'add' : null

  function closeSheet() {
    setIsAdding(false)
    onCloseMenu()
  }

  function tab(id: Tab, label: string, Icon: LucideIcon, onClick: () => void) {
    const isActive = active === id
    return (
      <button type="button" onClick={onClick} aria-current={isActive ? 'page' : undefined}
        className={`flex min-w-0 flex-1 flex-col items-center gap-1 pt-1 text-[11px] ${isActive ? 'font-bold text-[#2f9e00]' : 'text-[#5b6b8c]'}`}>
        <Icon size={22} />
        {label}
        <span className={`h-0.5 w-9 rounded-full ${isActive ? 'bg-[#2f9e00]' : 'bg-transparent'}`} />
      </button>
    )
  }

  function go(page: Tab) {
    closeSheet()
    onNavigate(page)
  }

  const actions = sheet === 'add' ? addActions : moreActions

  return (
    <div className="lg:hidden">
      {sheet && (
        <div className="fixed inset-0 z-30 flex items-end bg-slate-950/50" onClick={closeSheet}>
          <div role="dialog" aria-modal="true" aria-label={sheet === 'add' ? 'Add new' : 'Menu'}
            className="max-h-[80dvh] w-full overflow-y-auto rounded-t-3xl bg-white px-4 pb-28 pt-3" onClick={(event) => event.stopPropagation()}>
            <div className="mx-auto max-w-lg">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#04142d]">{sheet === 'add' ? 'Add new' : 'Menu'}</h2>
                <button type="button" aria-label="Close" onClick={closeSheet} className="rounded-full p-2 text-slate-500">
                  <X size={20} />
                </button>
              </div>
              {actions.map((action) => {
                const Icon = sheetIcons[action.Icon]
                return (
                  <button key={action.label} type="button"
                    onClick={() => {
                      closeSheet()
                      action.onSelect()
                    }}
                    className="flex w-full items-center gap-3 border-b border-slate-100 py-3 text-left font-semibold text-[#04142d] last:border-0">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-full ${action.Icon === 'camera' ? 'bg-[#8ce600] text-[#04142d]' : 'bg-[#e4fbcb] text-[#2f9e00]'}`}>
                      <Icon size={20} />
                    </span>
                    {action.label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      <nav aria-label="Mobile navigation" className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-30 rounded-[2rem] border border-slate-100 bg-white px-2 pb-1.5 pt-2 shadow-[0_8px_30px_-10px_rgba(4,20,45,0.35)]">
        <div className="mx-auto flex max-w-lg items-end">
          {tab('today', 'Dashboard', House, () => go('today'))}
          {tab('projects', 'Projects', FolderOpen, () => go('projects'))}
          <div className="flex w-20 shrink-0 justify-center">
            {addActions.length > 0 && (
              <button type="button" aria-label="Add new" aria-expanded={sheet === 'add'} onClick={() => {
                onCloseMenu()
                setIsAdding(sheet !== 'add')
              }}
                className="-mt-8 flex h-15 w-15 items-center justify-center rounded-full bg-[#8ce600] text-[#04142d] shadow-lg ring-4 ring-white">
                <Plus size={30} className={sheet === 'add' ? 'rotate-45' : ''} />
              </button>
            )}
          </div>
          {tab('reports', 'Reports', BarChart3, () => go('reports'))}
          {tab('daily-log', 'Daily log', FileText, () => go('daily-log'))}
        </div>
      </nav>
    </div>
  )
}
