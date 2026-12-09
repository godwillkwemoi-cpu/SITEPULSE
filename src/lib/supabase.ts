import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    'Supabase settings are missing. Check the .env.local file in the project folder.',
  )
}

const rememberPreferenceKey = 'sitepulse.remember-session'

function readRememberPreference(): boolean {
  if (typeof window === 'undefined') return true
  return window.localStorage.getItem(rememberPreferenceKey) !== 'false'
}

let rememberSession = readRememberPreference()
const authStorageKeys = new Set<string>()

export function getRememberMePreference(): boolean {
  return readRememberPreference()
}

export function setRememberMePreference(remember: boolean): void {
  rememberSession = remember

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(rememberPreferenceKey, String(remember))

    if (!remember) {
      for (const key of authStorageKeys) {
        window.localStorage.removeItem(key)
      }
    }
  }
}

const authStorage = {
  getItem(key: string): string | null {
    if (typeof window === 'undefined') return null
    authStorageKeys.add(key)

    return rememberSession
      ? window.localStorage.getItem(key)
      : window.sessionStorage.getItem(key)
  },
  setItem(key: string, value: string): void {
    if (typeof window === 'undefined') return
    authStorageKeys.add(key)

    if (rememberSession) {
      window.sessionStorage.removeItem(key)
      window.localStorage.setItem(key, value)
    } else {
      window.localStorage.removeItem(key)
      window.sessionStorage.setItem(key, value)
    }
  },
  removeItem(key: string): void {
    if (typeof window === 'undefined') return
    authStorageKeys.delete(key)

    window.localStorage.removeItem(key)
    window.sessionStorage.removeItem(key)
  },
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: authStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
