import { useEffect, useState } from 'react'

const APK_URL = '/downloads/SitePulse.apk'
const PACKAGE_ID = 'online.godwillbush.sitepulse.twa'
const KEY = 'sitepulse.apk-version'

// The APK opens the site with ?v=<number>. Read it once, before the address changes.
function installedApkVersion(): number | null {
  const version = new URLSearchParams(window.location.search).get('v')
  const inApk = document.referrer.startsWith(`android-app://${PACKAGE_ID}`)
  if (version || inApk) {
    // Older APKs have no number, so they count as 0.
    sessionStorage.setItem(KEY, version ?? sessionStorage.getItem(KEY) ?? '0')
  }
  const saved = sessionStorage.getItem(KEY)
  return saved === null ? null : Number(saved) || 0
}

const installed = installedApkVersion()

export default function AppUpdateBanner() {
  const [available, setAvailable] = useState(false)

  useEffect(() => {
    if (installed === null) return // Ordinary browser: nothing to update.

    function check() {
      fetch('/app-version.json', { cache: 'no-store' })
        .then((response) => response.json())
        .then((data: { version?: number }) => setAvailable(Number(data.version) > installed!))
        .catch(() => {}) // Offline: try again later.
    }

    check()
    window.addEventListener('online', check)
    return () => window.removeEventListener('online', check)
  }, [])

  if (!available) return null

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
      <span style={{ flex: 1 }}>A new version of the SitePulse app is ready.</span>
      <a
        href={APK_URL}
        download
        style={{ background: '#95f50a', color: '#101a2a', fontWeight: 700, padding: '8px 14px', borderRadius: 10 }}
      >
        Update
      </a>
      <button type="button" onClick={() => setAvailable(false)} aria-label="Later" style={{ color: '#fff', padding: 4 }}>
        ✕
      </button>
    </div>
  )
}
