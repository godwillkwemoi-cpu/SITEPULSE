import { useEffect, useState } from 'react'

const APK_URL = '/downloads/SitePulse.apk'
const PACKAGE_ID = 'online.godwillbush.sitepulse.twa'
const KEY = 'sitepulse.apk-version'
const SEEN = 'sitepulse.apk-seen' // highest app number this phone has opened
const HANDLED = 'sitepulse.apk-handled' // version already updated to or postponed

// The APK opens the site with ?v=<number>. Read it once, before the address changes.
function installedApkVersion(): number | null {
  const version = new URLSearchParams(window.location.search).get('v')
  const inApk = document.referrer.startsWith(`android-app://${PACKAGE_ID}`)
  if (version || inApk) {
    // Older APKs have no number, so they count as 0.
    sessionStorage.setItem(KEY, version ?? sessionStorage.getItem(KEY) ?? '0')
  }
  const saved = sessionStorage.getItem(KEY)
  if (saved === null) return null
  // Android can reopen an old screen without the number, so keep the highest one seen.
  const highest = Math.max(Number(saved) || 0, Number(localStorage.getItem(SEEN)) || 0)
  localStorage.setItem(SEEN, String(highest))
  return highest
}

const installed = installedApkVersion()

export default function AppUpdateBanner() {
  const [latest, setLatest] = useState(0)

  useEffect(() => {
    if (installed === null) return // Ordinary browser: nothing to update.

    function check() {
      fetch('/app-version.json', { cache: 'no-store' })
        .then((response) => response.json())
        .then((data: { version?: number }) => {
          const version = Number(data.version) || 0
          const handled = Number(localStorage.getItem(HANDLED)) || 0
          setLatest(version > installed! && version > handled ? version : 0)
        })
        .catch(() => {}) // Offline: try again later.
    }

    check()
    window.addEventListener('online', check)
    return () => window.removeEventListener('online', check)
  }, [])

  if (!latest) return null

  function hide() {
    localStorage.setItem(HANDLED, String(latest))
    setLatest(0)
  }

  return (
    <div
      role="status"
      style={{
        position: 'fixed', top: 12, left: 12, right: 12, zIndex: 1000,
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '12px 14px', borderRadius: 16,
        background: '#101a2a', color: '#fff', fontSize: 14,
        boxShadow: '0 8px 24px rgba(0,0,0,.25)',
      }}
    >
      <span style={{ flex: 1 }}>A new version of the SitePulse app is ready ({installed} → {latest}).</span>
      <a
        href={APK_URL}
        download
        onClick={hide}
        style={{ background: '#95f50a', color: '#101a2a', fontWeight: 700, padding: '8px 14px', borderRadius: 10 }}
      >
        Update
      </a>
      <button type="button" onClick={hide} aria-label="Later" style={{ color: '#fff', padding: 4 }}>
        ✕
      </button>
    </div>
  )
}
