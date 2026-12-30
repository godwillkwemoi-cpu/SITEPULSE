import { useState } from 'react'
import { BarChart3, Bot, CheckSquare, FileText, FolderOpen, HardHat, Home, Menu, MessageSquare, Plus, UserRound, X, type LucideIcon } from 'lucide-react'

export type SheetAction = { label: string; Icon: keyof typeof sheetIcons; onSelect: () => void }

const sheetIcons = {
  task: CheckSquare,
  update: FileText,
  project: FolderOpen,
  crew: HardHat,
  ai: Bot,
  feedback: MessageSquare,
  account: UserRound,
}

type Tab = 'today' | 'projects' | 'reports' | 'more'

type Props = {
  active: Tab
  addActions: SheetAction[]
  moreActions: SheetAction[]
  onNavigate: (page: 'today' | 'projects' | 'reports') => void
}

export default function BottomNav({ active, addActions, moreActions, onNavigate }: Props) {
  const [sheet, setSheet] = useState<'add' | 'more' | null>(null)

  function tab(id: Tab, label: string, Icon: LucideIcon, onClick: () => void) {
    const isActive = sheet === 'more' ? id === 'more' : active === id
    return (
      <button type="button" onClick={onClick} aria-current={isActive ? 'page' : undefined}
        className={`flex min-w-0 flex-1 flex-col items-center gap-1 pt-1 text-[11px] ${isActive ? 'font-bold text-[#2f9e00]' : 'text-[#5b6b8c]'}`}>
        <Icon size={22} />
        {label}
        <span className={`h-0.5 w-9 rounded-full ${isActive ? 'bg-[#2f9e00]' : 'bg-transparent'}`} />
      </button>
    )
  }

  function go(page: 'today' | 'projects' | 'reports') {
    setSheet(null)
    onNavigate(page)
  }

  const actions = sheet === 'add' ? addActions : moreActions

  return (
    <div className="lg:hidden">
      {sheet && (
        <div className="fixed inset-0 z-30 flex items-end bg-slate-950/50" onClick={() => setSheet(null)}>
          <div role="dialog" aria-modal="true" aria-label={sheet === 'add' ? 'Add new' : 'More'}
            className="max-h-[80dvh] w-full overflow-y-auto rounded-t-3xl bg-white px-4 pb-28 pt-3" onClick={(event) => event.stopPropagation()}>
            <div className="mx-auto max-w-lg">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#04142d]">{sheet === 'add' ? 'Add new' : 'More'}</h2>
                <button type="button" aria-label="Close" onClick={() => setSheet(null)} className="rounded-full p-2 text-slate-500">
                  <X size={20} />
                </button>
              </div>
              {actions.map((action) => {
                const Icon = sheetIcons[action.Icon]
                return (
                  <button key={action.label} type="button"
                    onClick={() => {
                      setSheet(null)
                      action.onSelect()
                    }}
                    className="flex w-full items-center gap-3 border-b border-slate-100 py-3 text-left font-semibold text-[#04142d] last:border-0">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e4fbcb] text-[#2f9e00]">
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

      <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-30 rounded-t-3xl border-t border-slate-200 bg-white px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_24px_-18px_rgba(4,20,45,0.5)]">
        <div className="mx-auto flex max-w-lg items-end">
          {tab('today', 'Dashboard', Home, () => go('today'))}
          {tab('projects', 'Projects', FolderOpen, () => go('projects'))}
          <div className="flex w-20 shrink-0 justify-center">
            {addActions.length > 0 && (
              <button type="button" aria-label="Add new" aria-expanded={sheet === 'add'} onClick={() => setSheet(sheet === 'add' ? null : 'add')}
                className="-mt-8 flex h-15 w-15 items-center justify-center rounded-full bg-[#8ce600] text-[#04142d] shadow-lg ring-4 ring-white">
                <Plus size={30} className={sheet === 'add' ? 'rotate-45' : ''} />
              </button>
            )}
          </div>
          {tab('reports', 'Reports', BarChart3, () => go('reports'))}
          {tab('more', 'More', Menu, () => setSheet(sheet === 'more' ? null : 'more'))}
        </div>
      </nav>
    </div>
  )
}
