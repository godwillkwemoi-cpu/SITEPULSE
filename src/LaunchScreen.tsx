import { useEffect, useState } from 'react'
import emblem from './assets/launch-emblem.png'
import wordmark from './assets/launch-wordmark.png'
import site from './assets/launch-site.jpg'

const SHOWN = 'sitepulse.launched'

// Without internet there is nothing to wait for, so the screen leaves sooner.
const SHOW_MS = navigator.onLine ? 2200 : 500

// Only for the installed app, and only once each time it is opened.
const shouldShow = (() => {
  const installed =
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    new URLSearchParams(window.location.search).get('source') === 'app' ||
    document.referrer.startsWith('android-app://')
  return installed && !sessionStorage.getItem(SHOWN)
})()

export default function LaunchScreen() {
  const [stage, setStage] = useState<'show' | 'fade' | 'done'>(shouldShow ? 'show' : 'done')

  useEffect(() => {
    if (!shouldShow) return
    const fade = window.setTimeout(() => setStage('fade'), SHOW_MS)
    const done = window.setTimeout(() => {
      sessionStorage.setItem(SHOWN, '1')
      setStage('done')
    }, SHOW_MS + 400)
    return () => {
      window.clearTimeout(fade)
      window.clearTimeout(done)
    }
  }, [])

  if (stage === 'done') return null

  return (
    <div
      role="status"
      aria-label="Loading SitePulse"
      className={`fixed inset-0 z-[100] overflow-hidden bg-[#021330] text-white transition-opacity duration-300 ${
        stage === 'fade' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <style>{`@keyframes sp-load { from { width: 6% } to { width: 100% } }`}</style>

      {/* Building and crane along the bottom. */}
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-md">
        <img src={site} alt="" className="w-full" />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#021330] to-transparent" />
      </div>

      {/* Green corner stripes. */}
      <svg aria-hidden="true" viewBox="0 0 260 280" className="absolute left-0 top-0 w-[46%] max-w-52">
        <path d="M0 0H92L0 82Z" fill="#3f9a06" />
        <path d="M124 0H250L0 214V108Z" fill="#8ce600" />
        <path d="M108 154L84 210L0 282V248Z" fill="#8ce600" />
      </svg>

      <div className="relative flex h-full flex-col items-center px-8 pt-[20dvh]">
        <img src={emblem} alt="" className="h-[22dvh] max-h-56" />
        <img src={wordmark} alt="SitePulse. Build. Track. Deliver." className="mt-5 w-full max-w-sm" />
        <div className="mt-9 h-2 w-3/4 max-w-xs overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-[#8ce600]" style={{ animation: `sp-load ${SHOW_MS}ms ease-out forwards` }} />
        </div>
        <p className="mt-4 text-base text-slate-300">Loading...</p>
      </div>
    </div>
  )
}
