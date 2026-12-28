import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'

// The installed app is often just "resumed" from memory, so it keeps running the old
// code until it is fully closed. This checks the live site for a newer build and offers
// a one-tap refresh.

const BUNDLE_PATTERN = /<script[^>]*type="module"[^>]*src="([^"]*\/assets\/[^"]+)"/

function runningBundle(): string | null {
  return (
    document
      .querySelector('script[type="module"][src*="/assets/"]')
      ?.getAttribute('src') ?? null
  )
}

async function publishedBundle(): Promise<string | null> {
  try {
    const response = await fetch('/index.html', { cache: 'no-store' })
    if (!response.ok) return null
    const match = (await response.text()).match(BUNDLE_PATTERN)
    return match ? match[1] : null
  } catch {
    return null
  }
}

function UpdatePrompt() {
  const [ready, setReady] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const checking = useRef(false)

  useEffect(() => {
    if (!import.meta.env.PROD) return
    const running = runningBundle()
    if (!running) return

    async function check() {
      if (checking.current) return
      if (!navigator.onLine || document.visibilityState !== 'visible') return
      checking.current = true
      const published = await publishedBundle()
      checking.current = false
      if (published && published !== running) setReady(true)
    }

    function onVisible() {
      if (document.visibilityState === 'visible') void check()
    }

    void check()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    const timer = window.setInterval(() => void check(), 5 * 60 * 1000)

    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
      window.clearInterval(timer)
    }
  }, [])

  if (!ready || dismissed) return null

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[60] flex items-center justify-between gap-3 bg-[#101a2a] px-4 pb-3 text-white shadow-lg"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)' }}
    >
      <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
        <RefreshCw size={16} className="shrink-0 text-lime-300" />
        A new version of SitePulse is ready.
      </span>
      <span className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="min-h-11 rounded-lg px-3 text-sm font-semibold text-slate-300 hover:bg-white/10"
        >
          Later
        </button>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-11 rounded-lg bg-lime-400 px-4 text-sm font-bold text-slate-950 hover:bg-lime-300"
        >
          Update now
        </button>
      </span>
    </div>
  )
}

export default UpdatePrompt