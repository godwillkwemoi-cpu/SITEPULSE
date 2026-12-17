import { Download } from 'lucide-react'

type Shot = {
  src: string
  alt: string
  title: string
  caption: string
  width: number
  height: number
  kind: 'phone' | 'paper'
}

const shots: Shot[] = [
  {
    src: '/screenshots/dashboard.webp',
    alt: 'SitePulse dashboard showing project progress, tasks, crew and equipment',
    title: 'Your site at a glance',
    caption: 'Project progress, tasks, crew and equipment on one screen.',
    width: 720,
    height: 1492,
    kind: 'phone',
  },
  {
    src: '/screenshots/daily-log.webp',
    alt: 'SitePulse daily log with progress, delay and safety updates',
    title: 'A clear daily log',
    caption: 'Progress, delays and safety notes, clearly marked and easy to search.',
    width: 720,
    height: 1492,
    kind: 'phone',
  },
  {
    src: '/screenshots/reports.webp',
    alt: 'SitePulse reports screen with a Share as PDF button',
    title: 'Reports in one tap',
    caption: 'Pick a project and a period, then share a PDF straight to WhatsApp.',
    width: 720,
    height: 1492,
    kind: 'phone',
  },
  {
    src: '/screenshots/pdf-report.webp',
    alt: 'Sample SitePulse PDF report with KPI cards and a status banner',
    title: 'A report you can send',
    caption: 'KPIs, tasks, site updates and photos in a clean, professional layout.',
    width: 720,
    height: 1018,
    kind: 'paper',
  },
  // To add more later, copy a block above, for example '/screenshots/tasks.webp'.
]

function ScreenshotsSection({ apkUrl }: { apkUrl: string }) {
  return (
    <section id="screens" className="scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div data-reveal="" className="sitepulse-reveal mx-auto max-w-3xl text-center">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#648512]">
            See it in action
          </p>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-[#101a2a] sm:text-4xl">
            From the site to a report in minutes.
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-600">
            Real screens from a SitePulse workspace. Log what happened, keep the team on the same
            page, and send a report people can read.
          </p>
        </div>

        <div className="-mx-4 mt-10 flex snap-x snap-mandatory items-start gap-5 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:mx-0 sm:px-0 lg:grid lg:grid-cols-4 lg:overflow-visible">
          {shots.map((shot) => (
            <figure
              key={shot.src}
              data-reveal=""
              className="sitepulse-reveal w-[70%] shrink-0 snap-center sm:w-[44%] lg:w-auto"
            >
              <div
                className={
                  shot.kind === 'phone'
                    ? 'overflow-hidden rounded-[2rem] border-[7px] border-[#101a2a] bg-[#101a2a] shadow-[0_28px_60px_-30px_rgba(16,26,42,.7)]'
                    : 'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_28px_60px_-30px_rgba(16,26,42,.45)]'
                }
              >
                <img
                  src={shot.src}
                  alt={shot.alt}
                  width={shot.width}
                  height={shot.height}
                  loading="lazy"
                  decoding="async"
                  className="block h-auto w-full"
                />
              </div>
              <figcaption className="mt-4 px-1">
                <p className="text-sm font-extrabold text-[#101a2a]">{shot.title}</p>
                <p className="mt-1 text-sm leading-6 text-slate-600">{shot.caption}</p>
              </figcaption>
            </figure>
          ))}
        </div>

        <div className="mt-8 flex justify-center">
          <a
            href={apkUrl}
            download="SitePulse.apk"
            className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-lime-400 px-6 py-3 text-sm font-extrabold text-[#101a2a] shadow-lg shadow-lime-900/10 transition hover:-translate-y-0.5 hover:bg-lime-300"
          >
            <Download size={18} />
            Download the Android app
          </a>
        </div>
      </div>
    </section>
  )
}

export default ScreenshotsSection