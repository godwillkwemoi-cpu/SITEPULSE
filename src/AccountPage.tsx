import { useEffect, useState } from 'react'
import { ArrowLeft, LogOut, UserRound } from 'lucide-react'
import { supabase } from './lib/supabase'

type AccountPageProps = {
  onBack: () => void
  onSignedOut: () => void
}

function AccountPage({ onBack, onSignedOut }: AccountPageProps) {
  const [email, setEmail] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSigningOut, setIsSigningOut] = useState(false)

  useEffect(() => {
    let isMounted = true

    async function loadAccount() {
      const { data, error } = await supabase.auth.getUser()

      if (!isMounted) return

      if (error) {
        setErrorMessage(error.message)
        return
      }

      setEmail(data.user?.email ?? '')
    }

    void loadAccount()

    return () => {
      isMounted = false
    }
  }, [])

  async function handleSignOut() {
    setErrorMessage('')
    setIsSigningOut(true)

    try {
      const { error } = await supabase.auth.signOut()

      if (error) throw error

      onSignedOut()
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Could not sign out. Please try again.',
      )
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-7 lg:px-8 lg:py-10">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950"
      >
        <ArrowLeft size={18} />
        Back to dashboard
      </button>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-100 text-lime-800">
            <UserRound size={26} />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-500">Your account</p>
            <h1 className="text-2xl font-bold text-slate-900">Account settings</h1>
          </div>
        </div>

        <div className="mt-8 rounded-2xl bg-slate-50 p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Signed in as
          </p>
          <p className="mt-2 break-all font-semibold text-slate-900">
            {email || 'Loading account…'}
          </p>
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="mt-5 rounded-xl bg-red-50 p-3 text-sm leading-5 text-red-700"
          >
            {errorMessage}
          </p>
        )}

        <button
          type="button"
          onClick={handleSignOut}
          disabled={isSigningOut}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 font-bold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          <LogOut size={18} />
          {isSigningOut ? 'Signing out…' : 'Sign out'}
        </button>
      </section>
    </main>
  )
}

export default AccountPage