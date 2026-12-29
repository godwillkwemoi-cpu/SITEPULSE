import { useEffect, useState } from 'react'
import ScreenshotsSection from './ScreenshotsSection'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Download,
  Menu,
  ShieldCheck,
  TriangleAlert,
  Users,
  UserRound,
  Wrench,
  X,
} from 'lucide-react'

type LandingPageProps = {
  onLogin: () => void
  onGetStarted: () => void
  onInstall: () => void
  installAvailable: boolean
  isInstalled: boolean
}

// Signed Android APK served from public/downloads/SitePulse.apk
const APK_URL = '/downloads/SitePulse.apk'

const marqueeItems = [
  { icon: Building2, label: 'Project progress' },
  { icon: CalendarDays, label: 'Tasks for the day' },
  { icon: Users, label: 'Crew & equipment' },
  { icon: ClipboardList, label: 'Daily site updates' },
  { icon: Activity, label: 'Reports that stay current' },
  { icon: ShieldCheck, label: 'Workspace roles' },
]

const problemCards = [
  {
    icon: CalendarDays,
    problem: 'The day starts with scattered task lists.',
    fix: 'Keep planned, active, and completed work together by project.',
  },
  {
    icon: TriangleAlert,
    problem: 'Delays and safety notes surface too late.',
    fix: 'Record site updates as they happen and make them easy to review.',
  },
  {
    icon: Wrench,
    problem: 'Crew and equipment assignments are hard to track.',
    fix: 'See who and what is assigned to each project and date.',
  },
]

function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200/80">
        <img
          src="/sitepulse-logo-mark.svg?v=2"
          alt=""
          className="h-full w-full object-contain"
          draggable={false}
        />
      </span>
      <span className={`text-xl font-black tracking-tight ${light ? 'text-white' : 'text-[#101a2a]'}`}>
        SITE<span className={light ? 'text-lime-300' : 'text-lime-600'}>PULSE</span>
      </span>
    </span>
  )
}

function LandingPage({
  onLogin,
  onGetStarted,
  onInstall,
  installAvailable,
  isInstalled,
}: LandingPageProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [showInstallHelp, setShowInstallHelp] = useState(false)

  useEffect(() => {
    const revealItems = document.querySelectorAll<HTMLElement>('[data-reveal]')

    if (!('IntersectionObserver' in window)) {
      revealItems.forEach((item) => item.setAttribute('data-revealed', 'true'))
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.setAttribute('data-revealed', 'true')
          observer.unobserve(entry.target)
        })
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    )

    revealItems.forEach((item) => observer.observe(item))
    return () => observer.disconnect()
  }, [])

  function handleInstall() {
    if (isInstalled) return
    if (installAvailable) {
      onInstall()
      return
    }
    setShowInstallHelp((open) => !open)
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#f5f6f2] text-[#101a2a]">
      <style>{`
        @keyframes sitepulse-rise {
          from { opacity: 0; transform: translate3d(0, 22px, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        @keyframes sitepulse-float {
          0%, 100% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(0, -9px, 0); }
        }
        @keyframes sitepulse-drift {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(18px, -14px, 0) scale(1.06); }
        }
        @keyframes sitepulse-dot-pulse {
          0% { box-shadow: 0 0 0 0 rgba(132,204,22,.55); }
          70% { box-shadow: 0 0 0 9px rgba(132,204,22,0); }
          100% { box-shadow: 0 0 0 0 rgba(132,204,22,0); }
        }
        @keyframes sitepulse-marquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        @keyframes sitepulse-zoom {
          from { transform: scale(1.02); }
          to { transform: scale(1.09); }
        }
        .sitepulse-rise { animation: sitepulse-rise .75s cubic-bezier(.2,.7,.25,1) both; }
        .sitepulse-rise-delay-1 { animation-delay: .12s; }
        .sitepulse-rise-delay-2 { animation-delay: .24s; }
        .sitepulse-rise-delay-3 { animation-delay: .36s; }
        .sitepulse-float { animation: sitepulse-float 6s ease-in-out infinite; }
        .sitepulse-ambient { animation: sitepulse-drift 16s ease-in-out infinite; }
        .sitepulse-pulse-dot { animation: sitepulse-dot-pulse 2.6s ease-out infinite; }
        .sitepulse-marquee-track { animation: sitepulse-marquee 34s linear infinite; }
        .sitepulse-marquee:hover .sitepulse-marquee-track,
        .sitepulse-marquee:focus-within .sitepulse-marquee-track { animation-play-state: paused; }
        .sitepulse-photo-zoom { animation: sitepulse-zoom 24s ease-in-out infinite alternate; }
        .sitepulse-reveal { opacity: 0; transform: translate3d(0, 26px, 0) scale(.985); transition: opacity .75s cubic-bezier(.2,.7,.25,1), transform .75s cubic-bezier(.2,.7,.25,1); }
        .sitepulse-reveal[data-revealed="true"] { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        .sitepulse-reveal[data-reveal-delay="1"] { transition-delay: .12s; }
        .sitepulse-reveal[data-reveal-delay="2"] { transition-delay: .24s; }
        .sitepulse-cta-glow { transition: transform .25s ease, box-shadow .25s ease, background-color .25s ease; }
        .sitepulse-cta-glow:hover { transform: translateY(-2px); box-shadow: 0 18px 42px -18px rgba(101,139,20,.8); }
        summary::-webkit-details-marker { display: none; }
        @media (prefers-reduced-motion: reduce) {
          .sitepulse-rise, .sitepulse-float, .sitepulse-ambient, .sitepulse-pulse-dot, .sitepulse-marquee-track, .sitepulse-photo-zoom { animation: none !important; }
          .sitepulse-reveal { opacity: 1; transform: none; transition: none; }
          .sitepulse-cta-glow { transition: none; }
          html { scroll-behavior: auto !important; }
        }
      `}</style>

      <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6 sm:pt-4 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-full border border-white/85 bg-white/80 px-3 py-2 shadow-[0_18px_55px_-32px_rgba(16,26,42,.48)] backdrop-blur-2xl sm:gap-4 sm:px-5 lg:px-6">
            <a href="#home" aria-label="SITEPULSE home" onClick={closeMenu} className="shrink-0">
              <Brand />
            </a>

            <nav aria-label="Main navigation" className="hidden items-center gap-2 lg:flex">
              <a href="#site-problems" className="rounded-full px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100/80 hover:text-[#101a2a]">Challenges</a>
              <a href="#solution" className="rounded-full px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100/80 hover:text-[#101a2a]">How it helps</a>
              <a href="#daily-flow" className="rounded-full px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100/80 hover:text-[#101a2a]">A site day</a>
              <a href="#faq" className="rounded-full px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100/80 hover:text-[#101a2a]">FAQ</a>
            </nav>

            <div className="hidden shrink-0 items-center gap-1 lg:flex">
              <button
                type="button"
                onClick={handleInstall}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-bold text-slate-600 transition hover:bg-slate-100/80 hover:text-[#101a2a]"
              >
                {isInstalled ? <CheckCircle2 size={16} /> : <Download size={16} />}
                {isInstalled ? 'Installed' : 'Install app'}
              </button>
              <button
                type="button"
                onClick={onLogin}
                aria-label="Log in to your account"
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100/80 hover:text-[#101a2a]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-[#334155] shadow-sm">
                  <UserRound size={16} strokeWidth={1.8} />
                </span>
                <span>Log in</span>
              </button>
              <button
                type="button"
                onClick={onGetStarted}
                className="sitepulse-cta-glow inline-flex min-h-11 items-center gap-2 rounded-full bg-[#101a2a] px-5 text-sm font-bold text-white shadow-lg shadow-slate-900/10 hover:bg-slate-800"
              >
                Get started <ArrowRight size={16} />
              </button>
            </div>

            <button
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white bg-white/70 text-[#101a2a] shadow-sm backdrop-blur-xl transition hover:bg-white lg:hidden"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>

          {menuOpen && (
            <nav aria-label="Mobile navigation" className="mx-auto mt-2 max-w-6xl rounded-[1.6rem] border border-white/90 bg-white/90 px-4 py-4 shadow-[0_20px_60px_-35px_rgba(16,26,42,.55)] backdrop-blur-2xl lg:hidden">
              <div className="mx-auto flex max-w-7xl flex-col gap-1">
                <a href="#site-problems" onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">The challenges</a>
                <a href="#solution" onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">How SITEPULSE helps</a>
                <a href="#daily-flow" onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">A day on site</a>
                <a href="#how-it-works" onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">Getting started</a>
                <a href="#faq" onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">FAQ</a>
                {!isInstalled && (
                  <a
                    href={APK_URL}
                    download="SitePulse.apk"
                    onClick={closeMenu}
                    className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <Download size={16} /> Download Android app
                  </a>
                )}
                <button type="button" onClick={() => { closeMenu(); handleInstall() }} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                  {isInstalled ? <CheckCircle2 size={16} /> : <Download size={16} />}
                  {isInstalled ? 'SITEPULSE installed' : 'Install app'}
                </button>
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                  <button type="button" onClick={() => { closeMenu(); onLogin() }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-slate-200 px-3 text-sm font-bold text-[#101a2a]"><UserRound size={16} strokeWidth={1.8} />Log in</button>
                  <button type="button" onClick={() => { closeMenu(); onGetStarted() }} className="min-h-11 rounded-full bg-lime-400 px-3 text-sm font-bold text-[#101a2a]">Get started</button>
                </div>
              </div>
            </nav>
          )}
        </div>
      </header>

      <section id="home" className="relative isolate scroll-mt-20">
        <div aria-hidden="true" className="sitepulse-ambient pointer-events-none absolute -left-48 top-10 -z-10 h-[30rem] w-[30rem] rounded-full bg-lime-200/35 blur-3xl" />
        <div aria-hidden="true" className="sitepulse-ambient pointer-events-none absolute -right-40 top-28 -z-10 h-[28rem] w-[28rem] rounded-full bg-cyan-100/60 blur-3xl" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14 lg:px-8 lg:pb-24 lg:pt-20">
          <div className="relative z-10 max-w-2xl">
            <p className="sitepulse-rise inline-flex items-center gap-2 rounded-full border border-white bg-white/65 px-3.5 py-2 text-xs font-bold uppercase tracking-[0.13em] text-[#4d6812] shadow-sm backdrop-blur-xl">
              <span className="sitepulse-pulse-dot h-2 w-2 rounded-full bg-lime-500 shadow-[0_0_14px_rgba(132,204,22,.8)]" />
              For the people running the site
            </p>
            <h1 className="sitepulse-rise sitepulse-rise-delay-1 mt-6 text-[2.65rem] font-black leading-[1.02] tracking-[-0.055em] text-[#101a2a] sm:text-6xl lg:text-[4.15rem]">
              When site updates are scattered,
              <span className="mt-2 block text-[#618414]">the whole job slows down.</span>
            </h1>
            <p className="sitepulse-rise sitepulse-rise-delay-2 mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              On a busy civil works site, tasks shift, equipment moves, and progress updates arrive from different people. SITEPULSE gives the team one shared place to plan the day, record changes, and see what needs attention.
            </p>

            <div className="sitepulse-rise sitepulse-rise-delay-3 mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onGetStarted}
                className="group sitepulse-cta-glow inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-lime-400 px-6 py-4 text-base font-extrabold text-[#101a2a] shadow-[0_12px_34px_-14px_rgba(101,139,20,.75)] transition duration-200 hover:-translate-y-1 hover:bg-lime-300"
              >
                Bring your site into focus <ArrowRight size={18} className="transition group-hover:translate-x-1" />
              </button>
              <button
                type="button"
                onClick={onLogin}
                className="inline-flex min-h-14 items-center justify-center rounded-2xl border border-white bg-white/55 px-6 py-4 text-base font-bold text-[#101a2a] shadow-sm backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-white/85"
              >
                Log in
              </button>
            </div>

            {!isInstalled && (
              <div className="mt-4 max-w-lg">
                <a
                  href={APK_URL}
                  download="SitePulse.apk"
                  className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-[#101a2a]/10 bg-white/70 px-5 py-3 text-sm font-bold text-[#101a2a] shadow-sm backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-white"
                >
                  <Download size={17} />
                  Download Android app (APK)
                </a>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Android: tap “Download anyway”, then open the file and allow installs from this source if asked.
                  iPhone: open this page in Safari, tap Share, then “Add to Home Screen”.
                </p>
              </div>
            )}

            <div className="mt-7 flex items-center gap-3 text-sm text-slate-500">
              <span className="flex -space-x-2" aria-hidden="true">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#f5f6f2] bg-[#d9e7c1] text-[10px] font-black text-[#31440a]">PL</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#f5f6f2] bg-[#c9ddec] text-[10px] font-black text-[#20394d]">EN</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#f5f6f2] bg-[#f3d8bc] text-[10px] font-black text-[#68421d]">QS</span>
              </span>
              <span>Designed around real site-team workflows.</span>
            </div>

            {showInstallHelp && !isInstalled && (
              <div role="status" className="mt-4 max-w-lg rounded-2xl border border-white/80 bg-white/65 p-4 text-sm leading-6 text-slate-600 shadow-xl shadow-slate-900/5 backdrop-blur-2xl">
                {installAvailable
                  ? 'Your browser can install SITEPULSE. Use the browser prompt to add it to your device.'
                  : 'After SITEPULSE is deployed over HTTPS, use your browser menu to install or add it to your home screen. On iPhone, open the Share menu and choose “Add to Home Screen.”'}
              </div>
            )}
          </div>

          <div className="relative mx-auto w-full max-w-[690px] lg:ml-auto">
            <div aria-hidden="true" className="sitepulse-float absolute -inset-5 rounded-[2.75rem] bg-gradient-to-br from-lime-300/45 via-white/25 to-sky-300/45 blur-2xl" />
            <div className="relative min-h-[430px] overflow-hidden rounded-[2.15rem] border border-white/80 bg-[#101a2a] shadow-[0_40px_100px_-42px_rgba(15,23,42,.62)] sm:min-h-[520px]">
              <img
                src="/sitepulse-engineers-planning.webp"
                alt="Two civil engineers reviewing a plan together at a construction site"
                className="sitepulse-photo-zoom absolute inset-0 h-full w-full object-cover object-center"
                loading="eager"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#08111f]/90 via-[#08111f]/20 to-[#08111f]/10" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#08111f]/40 via-transparent to-transparent" />

              <div className="absolute left-4 right-4 top-4 flex items-center justify-between gap-3 sm:left-6 sm:right-6 sm:top-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#101a2a]/35 px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-xl">
                  <Activity size={15} className="text-lime-300" />
                  Site coordination, in focus
                </div>
                <div className="rounded-full border border-white/20 bg-white/15 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.13em] text-white backdrop-blur-xl">
                  Built for the field
                </div>
              </div>

              <div className="sitepulse-float absolute right-4 top-[24%] w-[57%] max-w-[270px] rounded-2xl border border-white/60 bg-white/70 p-4 shadow-2xl shadow-black/20 backdrop-blur-2xl sm:right-7 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">One project view</p>
                    <p className="mt-1.5 text-sm font-extrabold leading-5 text-[#101a2a] sm:text-base">Riverside site works</p>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/60 bg-lime-300/70 text-[#46600e] shadow-sm backdrop-blur-xl"><Building2 size={17} /></span>
                </div>
                <div className="mt-4 flex items-end justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-600">Progress snapshot</span>
                  <span className="text-lg font-black text-[#101a2a]">72%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/70"><div className="h-full w-[72%] rounded-full bg-lime-500" /></div>
                <div className="mt-4 flex items-center justify-between border-t border-white/70 pt-3 text-[11px] font-semibold text-slate-600">
                  <span>Example product preview</span><span className="rounded-full border border-emerald-100 bg-emerald-50/80 px-2 py-1 text-emerald-800">On track</span>
                </div>
              </div>

              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4 sm:bottom-6 sm:left-6 sm:right-6">
                <div className="max-w-[72%] rounded-2xl border border-white/20 bg-[#101a2a]/30 p-4 text-white shadow-xl backdrop-blur-xl sm:p-5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-lime-200">One shared picture</p>
                  <p className="mt-2 text-lg font-bold leading-tight sm:text-2xl">The plan. The people. The progress.</p>
                </div>
                <div className="hidden h-12 w-12 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-lime-200 shadow-lg backdrop-blur-xl sm:flex">
                  <ArrowUpRight size={21} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="SITEPULSE tools" className="sitepulse-marquee relative overflow-hidden border-y border-white/70 bg-[#101a2a] py-4 shadow-[0_16px_36px_-26px_rgba(16,26,42,.8)]">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-[#101a2a] to-transparent sm:w-28" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-[#101a2a] to-transparent sm:w-28" />
        <div className="sitepulse-marquee-track flex w-max items-center">
          {[0, 1].map((copy) => (
            <div key={copy} aria-hidden={copy === 1} className="flex shrink-0 items-center">
              {marqueeItems.map(({ icon: Icon, label }) => (
                <div key={`${copy}-${label}`} className="mx-3 inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.07] px-5 py-3 text-sm font-bold text-white/90 shadow-lg shadow-black/10 backdrop-blur-xl sm:mx-4 sm:px-6">
                  <Icon size={17} className="shrink-0 text-lime-300" />
                  <span className="whitespace-nowrap">{label}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <ScreenshotsSection apkUrl={APK_URL} />

      <section id="site-problems"className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div data-reveal="" className="sitepulse-reveal mx-auto max-w-3xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#648512]">The site-level problems</p>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-[#101a2a] sm:text-4xl">Small gaps in information create big delays.</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">When plans, people, equipment, and updates are disconnected, teams lose time figuring out what is happening instead of moving the work forward.</p>
          </div>

          <div className="mt-11 grid gap-4 lg:grid-cols-3">
            {problemCards.map(({ icon: Icon, problem, fix }, index) => (
              <article key={problem} data-reveal="" data-reveal-delay={index} className={`sitepulse-reveal rounded-[1.7rem] border border-white/90 bg-white/55 p-6 shadow-[0_22px_55px_-40px_rgba(16,26,42,.45)] backdrop-blur-2xl transition duration-300 hover:-translate-y-1 hover:bg-white/80 hover:shadow-xl sm:p-7`}>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-100 bg-rose-50/75 text-rose-700 shadow-sm"><Icon size={21} /></span>
                <p className="mt-6 text-[10px] font-black uppercase tracking-[0.16em] text-rose-600">The friction</p>
                <h3 className="mt-2 text-xl font-extrabold leading-7 text-[#101a2a]">{problem}</h3>
                <div className="my-5 h-px bg-gradient-to-r from-slate-200 via-slate-100 to-transparent" />
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#638616]">How SITEPULSE helps</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">{fix}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="solution" className="scroll-mt-24 bg-white/70 px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.04fr_0.96fr] lg:gap-16">
          <div data-reveal="" className="sitepulse-reveal relative mx-auto w-full max-w-[620px]">
            <div aria-hidden="true" className="absolute -inset-5 rounded-[2.5rem] bg-gradient-to-tr from-sky-200/50 via-white/10 to-lime-200/50 blur-2xl" />
            <div className="relative min-h-[360px] overflow-hidden rounded-[2rem] border border-white bg-slate-200 shadow-[0_32px_80px_-38px_rgba(16,26,42,.45)] sm:min-h-[440px]">
              <img
                src="/sitepulse-engineer-field-update.webp"
                alt="A site engineer checking a tablet while work continues in the background"
                className="absolute inset-0 h-full w-full object-cover object-center"
                loading="lazy"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0b1422]/65 via-transparent to-transparent" />
              <div className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#101a2a]/30 px-3 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-xl sm:left-6 sm:top-6">
                <span className="h-2 w-2 rounded-full bg-lime-300" /> The field is where the work happens
              </div>
              <div className="sitepulse-float absolute bottom-4 right-4 w-[72%] max-w-[310px] rounded-2xl border border-white/60 bg-white/72 p-4 shadow-2xl backdrop-blur-2xl sm:bottom-6 sm:right-6 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-lime-100 bg-lime-50/80 text-[#587a12]"><ClipboardList size={18} /></span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">A clearer daily log</p>
                    <p className="mt-1 text-sm font-extrabold text-[#101a2a]">Progress · delay · safety</p>
                  </div>
                </div>
                <p className="mt-3 border-t border-white/70 pt-3 text-xs leading-5 text-slate-600">Capture the update while the details are still fresh.</p>
              </div>
            </div>
          </div>

          <div data-reveal="" className="sitepulse-reveal max-w-xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#648512]">One workspace. A clearer workday.</p>
            <h2 className="mt-4 text-3xl font-black leading-tight tracking-tight text-[#101a2a] sm:text-4xl">SITEPULSE turns daily site information into shared next steps.</h2>
            <p className="mt-5 text-base leading-7 text-slate-600">Give the team a simple place to plan tasks, follow project progress, assign crew and equipment, and log what is happening on site.</p>
            <div className="mt-7 space-y-4">
              {[
                'Start the day with tasks organized by project and date.',
                'See crew and equipment assignments without searching old messages.',
                'Keep progress, delays, and safety notes attached to the right project.',
              ].map((item) => (
                <div key={item} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lime-100 text-[#5c7d15]"><CheckCircle2 size={16} /></span>
                  <p className="text-sm leading-6 text-slate-700">{item}</p>
                </div>
              ))}
            </div>
            <button type="button" onClick={onGetStarted} className="group mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#101a2a] px-5 py-3 font-bold text-white shadow-lg shadow-slate-900/10 transition hover:-translate-y-0.5 hover:bg-slate-800">
              Get started <ArrowRight size={17} className="transition group-hover:translate-x-1" />
            </button>
          </div>
        </div>
      </section>

      <section id="daily-flow" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div data-reveal="" className="sitepulse-reveal mx-auto max-w-3xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#648512]">Built around a site day</p>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-[#101a2a] sm:text-4xl">From the morning plan to a clear handover.</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">Civil work changes as crews, equipment, and site conditions change. SITEPULSE helps keep the plan and the latest updates connected to each project.</p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              { icon: CalendarDays, stage: 'Before work starts', title: 'Set the day’s priorities', description: 'Review project tasks and check which crew and equipment are assigned.' },
              { icon: Activity, stage: 'As work moves', title: 'Capture what changes', description: 'Log progress, delays, and safety notes while the details are fresh.' },
              { icon: ClipboardList, stage: 'At handover', title: 'Leave useful context', description: 'Review task status and site updates so the next check-in has a clear starting point.' },
            ].map(({ icon: Icon, stage, title, description }, index) => (
              <article key={stage} data-reveal="" data-reveal-delay={index} className="sitepulse-reveal group rounded-[1.7rem] border border-white/90 bg-white/60 p-6 shadow-[0_22px_55px_-40px_rgba(16,26,42,.45)] backdrop-blur-2xl transition duration-300 hover:-translate-y-1 hover:bg-white/90 hover:shadow-xl sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#101a2a] text-lime-300 transition duration-300 group-hover:scale-105 group-hover:bg-lime-400 group-hover:text-[#101a2a]"><Icon size={20} /></span>
                  <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">0{index + 1}</span>
                </div>
                <p className="mt-6 text-[10px] font-black uppercase tracking-[0.16em] text-[#648512]">{stage}</p>
                <h3 className="mt-2 text-xl font-extrabold leading-7 text-[#101a2a]">{title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div data-reveal="" className="sitepulse-reveal grid gap-8 lg:grid-cols-[.72fr_1.28fr] lg:items-end">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#648512]">A straightforward setup</p>
              <h2 className="mt-4 text-3xl font-black tracking-tight text-[#101a2a] sm:text-4xl">Move from sign-up to site plan.</h2>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">Create an account, set up your workspace, and start bringing project work into one view. Add teammates when you are ready.</p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              { number: '01', icon: Users, title: 'Create your account', description: 'Sign up with your email and set your password.' },
              { number: '02', icon: Building2, title: 'Create a workspace', description: 'Set up the team space where your project information lives.' },
              { number: '03', icon: ClipboardList, title: 'Plan and coordinate', description: 'Add projects, organize today’s tasks, and share site updates.' },
            ].map(({ number, icon: Icon, title, description }, index) => (
              <article key={number} data-reveal="" data-reveal-delay={index} className="sitepulse-reveal rounded-[1.7rem] border border-white/90 bg-white/60 p-6 shadow-[0_20px_55px_-38px_rgba(16,26,42,.4)] backdrop-blur-2xl transition duration-300 hover:-translate-y-1 hover:bg-white/85 sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#101a2a] text-lime-300"><Icon size={20} /></span>
                  <span className="text-sm font-black tracking-[0.18em] text-slate-300">{number}</span>
                </div>
                <h3 className="mt-7 text-lg font-extrabold text-[#101a2a]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-24 bg-white/65 px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[.72fr_1.28fr] lg:gap-16">
          <div data-reveal="" className="sitepulse-reveal max-w-xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#648512]">Quick answers</p>
            <h2 id="faq-heading" className="mt-4 text-3xl font-black leading-tight tracking-tight text-[#101a2a] sm:text-4xl">A few things teams ask before getting started.</h2>
            <p className="mt-5 text-base leading-7 text-slate-600">Learn what you can coordinate in SITEPULSE, how a workspace begins, and how teammates can use it on site.</p>
          </div>

          <div className="space-y-3">
            {[
              { question: 'What can I manage in SITEPULSE?', answer: 'Keep project tasks, progress, crew and equipment assignments, and daily site updates together. Updates can cover progress, delays, or safety notes.' },
              { question: 'How do I get started?', answer: 'Create an account, set up a workspace, and add a project. Then you can organize tasks and record site updates against that project.' },
              { question: 'Can my team use it together?', answer: 'Yes. Invite teammates to your workspace and choose an available role, such as admin, engineer, or viewer, to match their responsibilities.' },
              { question: 'Can I use SITEPULSE on my phone?', answer: 'Yes. On Android, download the app from this page and install it. On iPhone, open SITEPULSE in Safari, tap Share, then “Add to Home Screen”. You can also use it directly in any mobile browser.' },
              { question: 'Can I manage more than one project?', answer: 'Yes. A workspace can hold multiple projects, with tasks and site updates attached to the relevant project.' },
            ].map(({ question, answer }, index) => (
              <details key={question} data-reveal="" data-reveal-delay={index % 3} className="sitepulse-reveal group rounded-2xl border border-white/90 bg-white/70 shadow-[0_18px_46px_-36px_rgba(16,26,42,.45)] backdrop-blur-xl transition duration-300 open:bg-white/95 open:shadow-[0_20px_55px_-35px_rgba(16,26,42,.35)]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl p-5 text-left text-sm font-extrabold text-[#101a2a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500 focus-visible:ring-offset-2 sm:p-6">
                  <span>{question}</span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition duration-300 group-open:rotate-180 group-open:border-lime-200 group-open:text-[#587a12]">
                    <ChevronDown size={17} />
                  </span>
                </summary>
                <p className="px-5 pb-5 text-sm leading-6 text-slate-600 sm:px-6 sm:pb-6">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8 lg:pb-24">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] border border-white/15 bg-[#101a2a] px-6 py-10 text-white shadow-[0_36px_90px_-38px_rgba(16,26,42,.55)] sm:px-10 sm:py-14 lg:px-14">
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-36 h-96 w-96 rounded-full bg-lime-300/20 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 left-1/3 h-80 w-80 rounded-full bg-sky-300/10 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-lime-300">Make the next workday clearer</p>
              <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Spend less time chasing updates.</h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">Bring the plan, project progress, and site notes into one shared workspace with SITEPULSE.</p>
            </div>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
              <button type="button" onClick={onGetStarted} className="inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-xl bg-lime-400 px-5 py-3.5 font-extrabold text-[#101a2a] transition hover:-translate-y-0.5 hover:bg-lime-300">
                Get started <ArrowRight size={17} />
              </button>
              <button type="button" onClick={onLogin} className="inline-flex min-h-[3.25rem] items-center justify-center rounded-xl border border-white/20 bg-white/[0.07] px-5 py-3.5 font-bold text-white backdrop-blur-xl transition hover:bg-white/[0.14]">
                Log in
              </button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200/70 bg-white/60 px-4 py-8 backdrop-blur-xl sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Brand />
            <p className="mt-3 text-xs leading-5 text-slate-500">Clearer coordination for the teams building our world.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm font-semibold text-slate-500">
            <button type="button" onClick={onLogin} className="hover:text-[#101a2a]">Log in</button>
            <button type="button" onClick={onGetStarted} className="hover:text-[#101a2a]">Get started</button>
            {!isInstalled && (
              <a href={APK_URL} download="SitePulse.apk" className="hover:text-[#101a2a]">Android app</a>
            )}
            <a href="/privacy-policy.html" className="hover:text-[#101a2a]">Privacy policy</a>
            <a href="/terms-and-conditions.html" className="hover:text-[#101a2a]">Terms</a>
          </div>
          <p className="text-xs text-slate-400">© {new Date().getFullYear()} SITEPULSE</p>
        </div>
      </footer>
    </main>
  )
}

export default LandingPage