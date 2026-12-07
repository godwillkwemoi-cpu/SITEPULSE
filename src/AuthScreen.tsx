import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import { LockKeyhole, Mail } from 'lucide-react'

type AuthScreenProps = {
  onContinueDemo: () => void
}

function AuthScreen({ onContinueDemo }: AuthScreenProps) {
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let mounted = true

    async function checkExistingSession() {
      const { data, error } = await supabase.auth.getSession()

      if (!mounted) return

      if (error) {
        setErrorMessage(error.message)
        setIsLoading(false)
        return
      }

      if (data.session) {
        onContinueDemo()
        return
      }

      setIsLoading(false)
    }

    void checkExistingSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        onContinueDemo()
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [onContinueDemo])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setErrorMessage('')
    setIsSubmitting(true)

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        })

        if (error) throw error

        if (data.session) {
          onContinueDemo()
        } else {
          setMessage(
            'Account created. Check your email and confirm your address, then return here to sign in.',
          )
          setIsSignUp(false)
          setPassword('')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

        if (error) throw error
        // The auth-state listener will open the app after sign-in.
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Something went wrong. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f4f0] px-5">
        <div className="w-full max-w-md animate-pulse rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mx-auto h-12 w-40 rounded-xl bg-slate-200" />
          <div className="mx-auto mt-8 h-7 w-56 rounded-lg bg-slate-200" />
          <div className="mt-8 h-12 rounded-xl bg-slate-100" />
          <div className="mt-4 h-12 rounded-xl bg-slate-100" />
          <div className="mt-6 h-12 rounded-xl bg-lime-100" />
        </div>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f4f0] px-5 py-10">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
        <div className="mb-8 text-center">
          <div className="mb-6 text-2xl font-black tracking-tight text-[#101a2a]">
            SITE<span className="text-lime-600">PULSE</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isSignUp ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {isSignUp
              ? 'Create an account to get started with SITEPULSE.'
              : 'Sign in to continue to your site workspace.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-sm font-semibold text-slate-700">
            Email address
            <span className="relative mt-2 block">
              <Mail
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-3 font-normal outline-none transition focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
              />
            </span>
          </label>

          <label className="block text-sm font-semibold text-slate-700">
            Password
            <span className="relative mt-2 block">
              <LockKeyhole
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="password"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={isSignUp ? 'At least 8 characters' : 'Your password'}
                className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-3 font-normal outline-none transition focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
              />
            </span>
          </label>

          {message && (
            <p
              role="status"
              className="rounded-xl bg-emerald-50 p-3 text-sm leading-5 text-emerald-800"
            >
              {message}
            </p>
          )}

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm leading-5 text-red-700"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 transition hover:bg-lime-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting
              ? 'Please wait…'
              : isSignUp
                ? 'Create account'
                : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          {isSignUp ? 'Already have an account?' : 'New to SITEPULSE?'}{' '}
          <button
            type="button"
            onClick={() => {
              setIsSignUp((current) => !current)
              setMessage('')
              setErrorMessage('')
            }}
            className="font-bold text-lime-800 hover:underline"
          >
            {isSignUp ? 'Sign in' : 'Create an account'}
          </button>
        </p>

        <p className="mt-6 text-center text-xs leading-5 text-slate-500">
          Your account is handled by Supabase Auth. Project data is not connected
          to Supabase yet, so please continue using sample data only for now.
        </p>
      </section>
    </main>
  )
}

export default AuthScreen