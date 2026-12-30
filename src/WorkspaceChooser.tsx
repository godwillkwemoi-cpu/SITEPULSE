import { useEffect } from 'react'
import { Building2, ChevronRight } from 'lucide-react'
import emblem from './assets/emblem-navy.png'
import site from './assets/workspace-site.webp'

type ChooserWorkspace = { id: string; name: string; role: string }

export default function WorkspaceChooser<T extends ChooserWorkspace>({
  workspaces,
  onChoose,
}: {
  workspaces: T[]
  onChoose: (workspace: T) => void
}) {
  // Match the phone's status bar to the navy corner while this screen is open.
  useEffect(() => {
    const existing = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const meta = existing ?? document.head.appendChild(Object.assign(document.createElement('meta'), { name: 'theme-color' }))
    const previous = meta.content
    meta.content = '#0c2139'
    return () => {
      if (existing) meta.content = previous
      else meta.remove()
    }
  }, [])

  return (
    <main className="flex min-h-dvh justify-center bg-[#f4f7fc] text-[#04142d]">
      <div className="@container relative flex w-full flex-col sm:max-w-[430px] overflow-hidden bg-[linear-gradient(180deg,#eaf2fd_0%,#f6f9fe_35%,#f4f7fc_100%)]">
        <img src={site} alt="" className="pointer-events-none absolute right-0 top-0 w-[57.75%]" />

        <svg aria-hidden="true" viewBox="0 0 360 265" className="pointer-events-none absolute left-0 top-0 w-[42.25%]">
          <path d="M0 0H253L0 157Z" fill="#0c2139" />
          <path d="M0 157L253 0H328L132 128L84 209L0 263Z" fill="#5ee000" />
          <path d="M145 134L263 62L352 0H360L264 66L231 120L110 196Z" fill="#6bd93a" opacity=".75" />
        </svg>

        <header className="relative flex items-center gap-[3.5%] px-[6.5%] pt-[29%]">
          <img src={emblem} alt="" className="w-[13%]" />
          <span className="h-14 w-px bg-[#04142d]/40" />
          <span>
            <span className="block text-[clamp(1.4rem,7.4cqw,2.4rem)] font-extrabold leading-none tracking-tight">
              SITE<span className="text-[#4fc400]">PULSE</span>
            </span>
            <span className="mt-1.5 block whitespace-nowrap text-[clamp(0.45rem,2.1cqw,0.7rem)] font-bold tracking-[0.2em]">
              BUILD. TRACK. DELIVER.
            </span>
          </span>
        </header>

        <section className="relative mx-[3%] mt-[8%] rounded-[1.75rem] bg-white px-[5%] pb-[5%] pt-[4.5%] shadow-[0_10px_35px_rgba(4,20,45,0.1)]">
          <span className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[#e4fbcb] text-[#1f9d00]">
            <Building2 size={28} />
          </span>
          <h1 className="mt-3 text-[clamp(1.4rem,6.6cqw,2.05rem)] font-extrabold tracking-tight">Choose a workspace</h1>
          <p className="mt-1.5 text-[clamp(0.8rem,3.6cqw,1.08rem)] text-[#5b6b8c]">
            Select the team workspace you want to open.
          </p>

          <ul className="mt-5 space-y-3">
            {workspaces.map((workspace) => (
              <li key={workspace.id}>
                <button
                  type="button"
                  onClick={() => onChoose(workspace)}
                  className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-3 text-left transition hover:border-[#5ee000] hover:bg-lime-50 active:scale-[0.99]"
                >
                  <img src="/sitepulse-logo-mark.svg?v=2" alt="" className="h-12 w-12 shrink-0 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[1.05rem] font-bold">{workspace.name}</span>
                    <span className="mt-0.5 block text-sm capitalize text-[#5b6b8c]">{workspace.role}</span>
                  </span>
                  <ChevronRight size={22} className="shrink-0 text-[#2b4470]" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <footer className="relative mt-auto pt-8">
          <svg aria-hidden="true" viewBox="0 0 390 80" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full">
            <path d="M0 80V62h14V50h12v18h16V44h18v24h14V56h22v14h20V48h10v-8h8v8h6v20h26V54h16v12h24V42h14v26h20V52h18V30h10v-8h6v8h8v34h12V36h16v-14l12-8 12 8v40h10V26h14V8h8v18h10v30h16V38h15v42Z" fill="#c5d4ee" opacity="0.35" />
          </svg>
          <div className="relative flex items-start justify-center gap-3 px-[7%] text-[#1d3557]">
            <span className="mt-2 h-px flex-1 bg-current opacity-60" />
            <p className="w-[68%] max-w-[17rem] text-center text-[clamp(0.55rem,2.6cqw,0.68rem)] font-bold leading-5 tracking-[0.3em]">
              SMARTER CONSTRUCTION TOGETHER
            </p>
            <span className="mt-2 h-px flex-1 bg-current opacity-60" />
          </div>
          <svg aria-hidden="true" viewBox="300 1590 552 256" className="pointer-events-none relative -mt-2 ml-auto block w-[64.8%]">
            <path d="M325 1846L641 1688L583 1759L421 1846Z" fill="#5ee000" />
            <path d="M447 1846L599 1763L660 1692L852 1590V1846Z" fill="#5ee000" />
            <path d="M475 1846L852 1666V1846Z" fill="#02162f" />
            <path d="M665 1825L852 1727" stroke="#2c4463" strokeWidth="5" />
          </svg>
        </footer>
      </div>
    </main>
  )
}
