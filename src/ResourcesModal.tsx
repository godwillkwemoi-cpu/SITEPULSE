import { useState, type FormEvent, type ReactNode } from 'react'
import { Briefcase, ChevronDown, Ellipsis, HardHat, Phone, Plus, Shapes, Tag, Trash2, Truck, UserPlus, UserRound, Users, Wrench, X } from 'lucide-react'
import siteArt from './assets/workspace-site.webp'
import type { CrewMember, CrewStatus, EquipmentRecord, EquipmentStatus } from './lib/resources'

type Tab = 'crew' | 'equipment'

type Props = {
  tab: Tab
  onTabChange: (tab: Tab) => void
  onClose: () => void
  canManage: boolean
  isLoading: boolean
  isSaving: boolean
  error: string
  crew: CrewMember[]
  equipment: EquipmentRecord[]
  crewName: string
  setCrewName: (value: string) => void
  crewRole: string
  setCrewRole: (value: string) => void
  crewPhone: string
  setCrewPhone: (value: string) => void
  onAddCrew: (event: FormEvent<HTMLFormElement>) => void
  onCrewStatus: (member: CrewMember, status: CrewStatus) => void
  onRemoveCrew: (member: CrewMember) => void
  equipmentName: string
  setEquipmentName: (value: string) => void
  equipmentType: string
  setEquipmentType: (value: string) => void
  assetTag: string
  setAssetTag: (value: string) => void
  onAddEquipment: (event: FormEvent<HTMLFormElement>) => void
  onEquipmentStatus: (item: EquipmentRecord, status: EquipmentStatus) => void
  onRemoveEquipment: (item: EquipmentRecord) => void
}

const roleSuggestions = ['Unskilled worker', 'Casual worker', 'Helper', 'Site supervisor', 'Engineer', 'Foreman', 'Surveyor', 'Safety officer', 'Operator', 'Mason', 'Carpenter', 'Steel fixer', 'Labourer']

const crewStatuses: Array<{ id: CrewStatus; label: string }> = [
  { id: 'active', label: 'Active' },
  { id: 'inactive', label: 'Inactive' },
]

const equipmentStatuses: Array<{ id: EquipmentStatus; label: string }> = [
  { id: 'available', label: 'Available' },
  { id: 'in_use', label: 'In use' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'retired', label: 'Retired' },
]

const statusStyle: Record<CrewStatus | EquipmentStatus, string> = {
  active: 'bg-[#e4fbcb] text-[#1f6300]',
  available: 'bg-[#e4fbcb] text-[#1f6300]',
  in_use: 'bg-sky-100 text-sky-800',
  maintenance: 'bg-amber-100 text-amber-800',
  inactive: 'bg-slate-100 text-slate-600',
  retired: 'bg-slate-100 text-slate-600',
}

const inputClass = 'min-h-12 w-full min-w-0 rounded-2xl border border-slate-300/80 bg-white pl-9 pr-2 text-base outline-none placeholder:text-[13px] placeholder:text-[#7b88a8] focus:border-[#8ce600] focus:ring-2 focus:ring-[#e4fbcb]'

function Field({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  return (
    <label className="block min-w-0 text-[13px] font-bold">
      {label}
      <span className="relative mt-1.5 block font-normal">
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#44557a]">{icon}</span>
        {children}
      </span>
    </label>
  )
}

const initialsOf = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join('')

export default function ResourcesModal(props: Props) {
  const { tab, canManage, isSaving, crew, equipment } = props
  const [menuId, setMenuId] = useState('')
  const [isRoleListOpen, setIsRoleListOpen] = useState(false)
  const isCrew = tab === 'crew'

  const close = () => {
    if (!isSaving) props.onClose()
  }

  const switchTab = (next: Tab) => {
    setMenuId('')
    setIsRoleListOpen(false)
    props.onTabChange(next)
  }

  const addButton = (
    <button type="submit" disabled={isSaving} className="flex min-h-12 w-full items-center justify-center gap-2 self-end rounded-2xl bg-[#8ce600] px-3 text-sm font-extrabold hover:bg-[#9bf50f] disabled:opacity-60">
      <Plus size={22} className="shrink-0" />
      {isSaving ? 'Saving…' : isCrew ? 'Add Member' : 'Add Equipment'}
    </button>
  )

  function row<S extends CrewStatus | EquipmentStatus>(options: {
    id: string
    name: string
    avatar: ReactNode
    lines: ReactNode
    status: S
    statuses: Array<{ id: S; label: string }>
    onStatus: (status: S) => void
    onDelete: () => void
  }) {
    const { id, name, status, statuses } = options
    const isMenuOpen = menuId === id
    return (
      <li key={id} className="rounded-3xl border border-slate-200 bg-white p-3">
        <div className="flex gap-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center self-center rounded-full bg-[#e0f3dc] text-lg font-extrabold">{options.avatar}</span>
          <div className="min-w-0 flex-1">
            <p className="break-words text-[15px] font-extrabold">{name}</p>
            <div className="mt-1 space-y-1 text-[13px] text-[#2c3c66]">{options.lines}</div>
          </div>
          <div className="flex shrink-0 flex-col items-end justify-between gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${statusStyle[status]}`}>
              <span className="h-2 w-2 rounded-full bg-current" />
              {statuses.find((option) => option.id === status)?.label ?? status}
            </span>
            {canManage && (
              <button type="button" aria-label={`Options for ${name}`} aria-expanded={isMenuOpen} onClick={() => setMenuId(isMenuOpen ? '' : id)} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#eef0fa] hover:bg-[#e2e5f5]">
                <Ellipsis size={20} />
              </button>
            )}
          </div>
        </div>
        {canManage && isMenuOpen && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            {statuses.filter((option) => option.id !== status).map((option) => (
              <button key={option.id} type="button" onClick={() => { setMenuId(''); options.onStatus(option.id) }} className="min-h-10 rounded-full border border-slate-200 px-3.5 text-xs font-bold hover:bg-slate-50">
                Mark {option.label.toLowerCase()}
              </button>
            ))}
            <button type="button" aria-label={`Delete ${name}`} onClick={() => { setMenuId(''); options.onDelete() }} className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border border-red-200 px-3.5 text-xs font-bold text-red-700 hover:bg-red-50">
              <Trash2 size={15} /> Delete
            </button>
          </div>
        )}
      </li>
    )
  }

  const count = isCrew ? crew.length : equipment.length

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-[#04142d]/60 backdrop-blur-[2px]" onClick={close}>
      <div className="flex min-h-full items-center justify-center p-3 sm:p-4">
        <div role="dialog" aria-modal="true" aria-labelledby="resources-title" onClick={(event) => event.stopPropagation()} className="relative w-full max-w-md overflow-hidden rounded-[2rem] bg-white p-3.5 text-[#04142d] shadow-2xl sm:p-5">
          <img src={siteArt} alt="" className="pointer-events-none absolute right-0 top-0 h-32 w-[55%] object-cover object-top opacity-45 grayscale [mask-image:linear-gradient(to_right,transparent,black_55%)]" />
          <span aria-hidden="true" className="pointer-events-none absolute right-0 top-0 h-4 w-40 bg-[#7ae000] [clip-path:polygon(45%_0,100%_0,0_100%)]" />
          <span aria-hidden="true" className="pointer-events-none absolute right-0 top-24 h-12 w-12 bg-[#7ae000] [clip-path:polygon(100%_0,100%_45%,0_100%)]" />
          <button type="button" aria-label="Close" disabled={isSaving} onClick={close} className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[#eef0fa] shadow-sm ring-4 ring-white/80">
            <X size={22} />
          </button>

          <div className="relative flex items-center gap-3 pr-11 pt-1">
            <span className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#e4fbcb]">
              <HardHat size={26} />
              <Users size={24} className="-mt-1" />
            </span>
            <div className="min-w-0">
              <h2 id="resources-title" className="text-[22px] font-extrabold leading-tight">Crew &amp; Equipment</h2>
              <p className="mt-1 text-[13px] leading-5 text-[#44557a]">Add crew members and equipment used on site.</p>
            </div>
          </div>

          <div role="tablist" className="relative mt-4 grid grid-cols-2 overflow-hidden rounded-2xl bg-[#eef0fa]">
            {([['crew', 'Crew', Users, crew.length], ['equipment', 'Equipment', Wrench, equipment.length]] as const).map(([id, label, Icon, total]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => switchTab(id)} className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl border-b-4 px-2 text-sm font-bold ${tab === id ? 'border-[#8ce600] bg-[#04162e] text-white' : 'border-transparent'}`}>
                <Icon size={22} className="shrink-0" />
                {label} ({total})
              </button>
            ))}
          </div>

          {props.error && <p role="alert" className="relative mt-4 break-words rounded-2xl bg-red-50 p-3 text-sm text-red-700">{props.error}</p>}

          {props.isLoading ? (
            <div className="mt-4 animate-pulse space-y-3">
              <div className="h-24 rounded-3xl bg-slate-100" />
              <div className="h-20 rounded-3xl bg-slate-100" />
            </div>
          ) : (
            <>
              {canManage ? (
                <form onSubmit={isCrew ? props.onAddCrew : props.onAddEquipment} className="relative mt-4 rounded-3xl border border-slate-200 bg-[#f6f7fd] p-3.5">
                  <h3 className="flex items-center gap-3 text-base font-extrabold">
                    {isCrew ? <UserPlus size={28} className="text-[#5fcf00]" /> : <Truck size={28} className="text-[#5fcf00]" />}
                    {isCrew ? 'Add Crew Member' : 'Add Equipment'}
                  </h3>
                  <div className="mt-3 grid gap-3 min-[360px]:grid-cols-2">
                    {isCrew ? (
                      <>
                        <Field label="Full name" icon={<UserRound size={18} />}>
                          <input required maxLength={160} value={props.crewName} onChange={(event) => props.setCrewName(event.target.value)} placeholder="Amina Otieno" className={inputClass} />
                        </Field>
                        <div className="relative min-w-0">
                          <Field label="Role" icon={<Briefcase size={18} />}>
                            <input required maxLength={100} value={props.crewRole} onChange={(event) => props.setCrewRole(event.target.value)} onFocus={() => setIsRoleListOpen(false)} placeholder="Supervisor" className={`${inputClass} !pr-8`} />
                          </Field>
                          <button type="button" aria-label="Choose a role" aria-expanded={isRoleListOpen} onClick={() => setIsRoleListOpen((open) => !open)} className="absolute bottom-0 right-0 flex h-12 w-9 items-center justify-center">
                            <ChevronDown size={18} />
                          </button>
                          {isRoleListOpen && (
                            <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-52 overflow-y-auto rounded-2xl border border-slate-200 bg-white py-1 shadow-xl">
                              {roleSuggestions.map((role) => (
                                <li key={role}>
                                  <button type="button" onClick={() => { props.setCrewRole(role); setIsRoleListOpen(false) }} className="min-h-10 w-full px-4 text-left text-sm hover:bg-[#e4fbcb]">{role}</button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <Field label="Phone (optional)" icon={<Phone size={18} />}>
                          <input type="tel" value={props.crewPhone} onChange={(event) => props.setCrewPhone(event.target.value)} placeholder="0712 345678" className={inputClass} />
                        </Field>
                      </>
                    ) : (
                      <>
                        <Field label="Equipment name" icon={<Truck size={18} />}>
                          <input required maxLength={160} value={props.equipmentName} onChange={(event) => props.setEquipmentName(event.target.value)} placeholder="e.g. Excavator" className={inputClass} />
                        </Field>
                        <Field label="Type" icon={<Shapes size={18} />}>
                          <input required maxLength={100} value={props.equipmentType} onChange={(event) => props.setEquipmentType(event.target.value)} placeholder="Earthmoving" className={inputClass} />
                        </Field>
                        <Field label="Asset tag (optional)" icon={<Tag size={18} />}>
                          <input value={props.assetTag} onChange={(event) => props.setAssetTag(event.target.value)} placeholder="e.g. EX-014" className={inputClass} />
                        </Field>
                      </>
                    )}
                    {addButton}
                  </div>
                </form>
              ) : (
                <p className="mt-4 rounded-2xl bg-slate-50 p-3 text-sm text-slate-600">Read-only list. Only workspace owners and admins can make changes here.</p>
              )}

              <h3 className="mt-5 flex items-center gap-3 text-base font-extrabold">
                {isCrew ? <Users size={26} className="text-[#5fcf00]" /> : <Wrench size={24} className="text-[#5fcf00]" />}
                {isCrew ? 'Team on Site' : 'Equipment on Site'} ({count})
              </h3>
              {count === 0 ? (
                <p className="mt-3 rounded-3xl border border-dashed border-slate-300 p-4 text-sm text-[#44557a]">
                  {isCrew ? 'No crew members yet.' : 'No equipment yet.'}
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {isCrew
                    ? crew.map((member) => row<CrewStatus>({
                        id: member.id,
                        name: member.full_name,
                        avatar: initialsOf(member.full_name),
                        lines: (
                          <>
                            <p className="flex items-center gap-2"><HardHat size={16} className="shrink-0" />{member.role}</p>
                            {member.phone && <p className="flex items-center gap-2"><Phone size={16} className="shrink-0" /><a href={`tel:${member.phone}`}>{member.phone}</a></p>}
                          </>
                        ),
                        status: member.status,
                        statuses: crewStatuses,
                        onStatus: (status) => props.onCrewStatus(member, status),
                        onDelete: () => props.onRemoveCrew(member),
                      }))
                    : equipment.map((item) => row<EquipmentStatus>({
                        id: item.id,
                        name: item.name,
                        avatar: <Truck size={24} />,
                        lines: (
                          <>
                            <p className="flex items-center gap-2"><Shapes size={16} className="shrink-0" />{item.equipment_type}</p>
                            {item.asset_tag && <p className="flex items-center gap-2"><Tag size={16} className="shrink-0" />{item.asset_tag}</p>}
                          </>
                        ),
                        status: item.status,
                        statuses: equipmentStatuses,
                        onStatus: (status) => props.onEquipmentStatus(item, status),
                        onDelete: () => props.onRemoveEquipment(item),
                      }))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
