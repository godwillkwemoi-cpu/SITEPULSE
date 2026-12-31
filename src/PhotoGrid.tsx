import { useEffect, useState } from 'react'
import { getPhotoUrls } from './lib/site-updates'

// Photos live in a private bucket, so each one is shown through a short-lived link.
const urlCache = new Map<string, { url: string; expires: number }>()

// banner: two wide photos side by side, as on the Daily log cards.
function PhotoGrid({ paths, banner = false }: { paths: string[]; banner?: boolean }) {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [failed, setFailed] = useState(false)
  const [openUrl, setOpenUrl] = useState<string | null>(null)
  const key = paths.join('|')

  useEffect(() => {
    if (paths.length === 0) return
    let cancelled = false
    const now = Date.now()
    const found: Record<string, string> = {}
    const missing: string[] = []

    for (const path of paths) {
      const hit = urlCache.get(path)
      if (hit && hit.expires > now) found[path] = hit.url
      else missing.push(path)
    }

    setUrls(found)
    setFailed(false)
    if (missing.length === 0) return

    getPhotoUrls(missing, 3600)
      .then((fresh) => {
        if (cancelled) return
        const expires = Date.now() + 50 * 60 * 1000
        for (const [path, url] of Object.entries(fresh)) {
          urlCache.set(path, { url, expires })
        }
        setUrls((current) => ({ ...current, ...fresh }))
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })

    return () => {
      cancelled = true
    }
  }, [key])

  if (paths.length === 0) return null

  return (
    <>
      <div className={`mt-3 grid gap-2 ${banner ? (paths.length > 1 ? 'grid-cols-2' : 'grid-cols-1') : 'grid-cols-2 sm:grid-cols-4'}`}>
        {(banner ? paths.slice(0, 2) : paths).map((path, index) =>
          urls[path] ? (
            <button
              key={path}
              type="button"
              onClick={() => setOpenUrl(urls[path])}
              className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
            >
              <img
                src={urls[path]}
                alt="Site photo"
                loading="lazy"
                className={banner ? 'h-28 w-full object-cover' : 'aspect-square w-full object-cover'}
              />
              {banner && index === 1 && paths.length > 2 && (
                <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/70 px-2 py-0.5 text-xs font-bold text-white">+{paths.length - 2}</span>
              )}
            </button>
          ) : (
            <div
              key={path}
              className={`flex ${banner ? 'h-28' : 'aspect-square'} items-center justify-center rounded-xl bg-slate-100 px-2 text-center text-[11px] text-slate-500`}
            >
              {failed ? 'Photo available when online' : 'Loading…'}
            </div>
          ),
        )}
      </div>

      {openUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setOpenUrl(null)}
        >
          <button
            type="button"
            aria-label="Close photo"
            className="absolute right-4 top-4 rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-slate-900"
            onClick={() => setOpenUrl(null)}
          >
            Close
          </button>
          <img
            src={openUrl}
            alt="Site photo, full size"
            className="max-h-full max-w-full rounded-lg object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </>
  )
}

export default PhotoGrid