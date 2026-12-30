import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import {
  getRememberMePreference,
  setRememberMePreference,
  supabase,
} from './lib/supabase'

type AuthScreenProps = {
  onContinueDemo: () => void
  initialMode?: 'sign-in' | 'sign-up'
  onBackToLanding?: () => void
}

function AuthScreen({
  onContinueDemo,
  initialMode = 'sign-up',
  onBackToLanding,
}: AuthScreenProps) {
  const recoveryFlowRef = useRef(window.location.hash.includes('type=recovery'))
  const [isSignUp, setIsSignUp] = useState(initialMode === 'sign-up')
  const [isForgotPassword, setIsForgotPassword] = useState(false)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(recoveryFlowRef.current)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(getRememberMePreference)
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let mounted = true

    if (recoveryFlowRef.current) {
      setIsPasswordRecovery(true)
    }

    async function checkExistingSession() {
      const { data, error } = await supabase.auth.getSession()

      if (!mounted) return

      if (error) {
        setErrorMessage(error.message)
        setIsLoading(false)
        return
      }

      if (data.session && !recoveryFlowRef.current) {
        onContinueDemo()
        return
      }

      setIsLoading(false)
    }

    void checkExistingSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        recoveryFlowRef.current = true
        setIsPasswordRecovery(true)
        setIsForgotPassword(false)
        setIsLoading(false)
        setMessage('')
        setErrorMessage('')
        return
      }

      if (session && !recoveryFlowRef.current) {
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
      if (isForgotPassword) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        })

        if (error) throw error

        setMessage(
          'If an account exists for this email, a password reset link has been sent. Check your inbox.',
        )
      } else if (isPasswordRecovery) {
        if (password !== confirmPassword) {
          throw new Error('The passwords do not match.')
        }

        const { error } = await supabase.auth.updateUser({ password })

        if (error) throw error

        setPassword('')
        setConfirmPassword('')
        setIsPasswordRecovery(false)
        window.history.replaceState(
          {},
          document.title,
          `${window.location.pathname}${window.location.search}`,
        )
        onContinueDemo()
      } else if (isSignUp) {
        setRememberMePreference(rememberMe)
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
          setShowPassword(false)
        }
      } else {
        setRememberMePreference(rememberMe)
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

    async function handleGoogleSignIn() {
    setMessage('')
    setErrorMessage('')
    setIsSubmitting(true)
    setRememberMePreference(rememberMe)

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: { prompt: 'select_account' }, // always show the email chooser
      },
    })

    if (error) {
      setErrorMessage(error.message)
      setIsSubmitting(false)
    }
  }

  function switchMode(signUp: boolean) {
    setIsSignUp(signUp)
    setIsForgotPassword(false)
    setMessage('')
    setErrorMessage('')
    setShowPassword(false)
    setConfirmPassword('')
  }

  function exitPasswordRecovery() {
    recoveryFlowRef.current = false
    setIsPasswordRecovery(false)
    setPassword('')
    setConfirmPassword('')
    setMessage('')
    setErrorMessage('')
    window.history.replaceState(
      {},
      document.title,
      `${window.location.pathname}${window.location.search}`,
    )
    switchMode(false)
  }

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#edf2f3] px-5 py-8">
        <div className="w-full max-w-5xl overflow-hidden rounded-[30px] bg-white shadow-2xl shadow-slate-900/10 lg:grid lg:grid-cols-2">
          <div className="hidden min-h-[620px] animate-pulse bg-[#101a2a] p-10 lg:block">
            <div className="h-8 w-36 rounded-lg bg-white/15" />
            <div className="mt-20 h-9 w-4/5 rounded-lg bg-white/15" />
            <div className="mt-4 h-5 w-3/5 rounded-lg bg-white/10" />
            <div className="mt-12 h-52 rounded-2xl bg-white/10" />
          </div>
          <div className="animate-pulse p-8 sm:p-12">
            <div className="h-5 w-28 rounded bg-slate-200" />
            <div className="mt-8 h-9 w-3/4 rounded-lg bg-slate-200" />
            <div className="mt-3 h-5 w-full rounded bg-slate-100" />
            <div className="mt-10 h-12 rounded-xl bg-slate-100" />
            <div className="mt-4 h-12 rounded-xl bg-slate-100" />
            <div className="mt-6 h-12 rounded-xl bg-lime-100" />
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-white sm:bg-[#edf2f3] sm:px-6 sm:py-8">
      {/* Corner shapes on phones. */}
      <svg aria-hidden="true" viewBox="0 0 270 170" className="pointer-events-none absolute left-0 top-0 z-10 w-[48%] max-w-52 sm:hidden">
        <path d="M0 0H270C220 30 190 62 130 84C85 80 40 105 0 140Z" fill="#061326" />
        <path d="M0 140C40 100 80 78 130 84C170 82 210 62 245 30C200 92 150 106 105 100C70 100 40 135 0 170Z" fill="#8ce600" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 300 170" className="pointer-events-none absolute bottom-0 right-0 z-10 w-[55%] max-w-60 sm:hidden">
        <path d="M300 0L255 85L300 62Z" fill="#8ce600" />
        <path d="M300 75C220 130 150 118 60 170H170Z" fill="#8ce600" />
        <path d="M300 88L170 170H0C80 135 190 150 300 88V170H170Z" fill="#061326" />
      </svg>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-28 top-10 h-80 w-80 rounded-full bg-lime-200/40 blur-3xl" />
        <div className="absolute -right-28 bottom-0 h-96 w-96 rounded-full bg-sky-200/40 blur-3xl" />
      </div>

      <section className="relative grid w-full max-w-6xl overflow-hidden bg-white sm:rounded-[28px] sm:border sm:border-white/80 sm:shadow-[0_28px_90px_-35px_rgba(15,23,42,0.35)] lg:min-h-[720px] lg:grid-cols-[1.02fr_0.98fr]">
        <aside className="relative hidden overflow-hidden bg-[#101a2a] px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-14 xl:py-12">
          <div aria-hidden="true" className="absolute inset-0 opacity-80">
            <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-lime-400/15 blur-3xl" />
            <div className="absolute -bottom-24 -left-20 h-80 w-80 rounded-full bg-sky-400/10 blur-3xl" />
            <div
              className="absolute inset-0 opacity-[0.12]"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(255,255,255,.32) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.32) 1px, transparent 1px)',
                backgroundSize: '34px 34px',
              }}
            />
          </div>

          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5 shadow-lg shadow-black/20">
                <img
                  src="/sitepulse-logo-mark.svg?v=2"
                  alt=""
                  className="h-full w-full object-contain"
                  draggable={false}
                />
              </span>
              <span className="text-xl font-black tracking-tight">
                SITE<span className="text-lime-400">PULSE</span>
              </span>
            </div>

            <div className="mt-16 max-w-lg xl:mt-20">
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-lime-300">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-400" />
                Fieldwork, in focus
              </p>
              <h1 className="text-4xl font-bold leading-[1.08] tracking-tight xl:text-[46px]">
                Clarity on site.
                <span className="mt-1 block text-lime-300">Confidence in every decision.</span>
              </h1>
              <p className="mt-5 max-w-md text-sm leading-7 text-slate-300 xl:text-base">
                Bring projects, daily tasks, crew activity, and site updates together in one workspace built for the people who build our world.
              </p>
            </div>
          </div>

          <div className="relative z-10 my-10 xl:my-12">
            <div className="absolute -inset-4 rounded-[28px] bg-lime-300/[0.04] blur-2xl" />
            <div className="relative overflow-hidden rounded-[22px] border border-white/15 bg-[#152238]/90 p-5 shadow-2xl shadow-black/20 backdrop-blur-sm xl:p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-400/15 text-lime-300">
                    <Building2 size={19} />
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Product preview</p>
                    <p className="mt-0.5 text-sm font-semibold">One view of the work</p>
                  </div>
                </div>
                <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-200">
                  SITE OVERVIEW
                </span>
              </div>

              <div className="grid grid-cols-[1.1fr_0.9fr] gap-3">
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-slate-300">Project progress</p>
                      <p className="mt-1 text-2xl font-bold">72<span className="text-base text-slate-400">%</span></p>
                    </div>
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-lime-400/15 text-lime-300">
                      <Activity size={16} />
                    </span>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-[72%] rounded-full bg-lime-400" />
                  </div>
                  <p className="mt-2 text-[10px] text-slate-400">Track progress without losing the details.</p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="text-xs font-medium text-slate-300">Today’s focus</p>
                  <div className="mt-3 space-y-2.5">
                    <div className="flex items-center gap-2 text-[10px] text-slate-200">
                      <CheckCircle2 size={14} className="shrink-0 text-lime-300" />
                      Plan work
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-slate-200">
                      <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-sky-300/70" />
                      Coordinate teams
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-slate-400">
                      <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25" />
                      Share updates
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.035] px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-300/10 text-sky-200">
                    <ShieldCheck size={16} />
                  </span>
                  <div>
                    <p className="text-xs font-semibold">Your team, on the same page</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">Projects · Tasks · Site updates</p>
                  </div>
                </div>
                <ArrowRight size={16} className="text-lime-300" />
              </div>
            </div>
          </div>

          <p className="relative z-10 text-xs text-slate-400">
            Made for clearer days in the field.
          </p>
        </aside>

        <section className="flex items-center justify-center px-6 pb-28 pt-20 sm:px-10 sm:py-12 lg:px-10 xl:px-14">
          <div className="w-full max-w-md">
            {onBackToLanding && !isPasswordRecovery && (
              <button
                type="button"
                onClick={onBackToLanding}
                className="mb-4 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-[#101a2a]"
              >
                <ArrowLeft size={16} /> Back to SITEPULSE
              </button>
            )}
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200">
                <img
                  src="/sitepulse-logo-mark.svg?v=2"
                  alt=""
                  className="h-full w-full object-contain"
                  draggable={false}
                />
              </span>
              <span className="text-2xl font-black tracking-tight text-[#101a2a]">
                SITE<span className="text-lime-600">PULSE</span>
              </span>
            </div>

            <div className="mb-8">
              <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.19em] text-lime-700">
                Your fieldwork, in sync
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-[#101a2a] sm:text-[34px]">
                {isPasswordRecovery
                  ? 'Choose a new password'
                  : isForgotPassword
                    ? 'Reset your password'
                    : isSignUp
                      ? 'Create your account'
                      : 'Welcome back'}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {isPasswordRecovery
                  ? 'Choose a new password for your SITEPULSE account.'
                  : isForgotPassword
                    ? 'Enter your account email and we’ll send a password reset link.'
                    : isSignUp
                      ? 'Start with your account. Your workspace comes next.'
                      : 'Sign in to pick up where your team left off.'}
              </p>
            </div>

            {!isForgotPassword && !isPasswordRecovery && (
              <div
                role="tablist"
                aria-label="Choose account action"
                className="mb-7 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100/80 p-1"
              >
              <button
                type="button"
                role="tab"
                aria-selected={isSignUp}
                onClick={() => switchMode(true)}
                className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                  isSignUp
                    ? 'bg-white text-[#101a2a] shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Create account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isSignUp}
                onClick={() => switchMode(false)}
                className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                  !isSignUp
                    ? 'bg-white text-[#101a2a] shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign in
              </button>
              </div>
            )}

                        {!isForgotPassword && !isPasswordRecovery && (
              <>
                <button
  type="button"
  onClick={() => void handleGoogleSignIn()}
  disabled={isSubmitting}
  className="flex w-full justify-center rounded-md focus:outline-none focus:ring-4 focus:ring-lime-100 disabled:opacity-60"
>
  <img src="/google-button.png" alt="Sign in with Google" className="h-11 w-auto" />
</button>
                <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                  <span className="h-px flex-1 bg-slate-200" />
                  or use your email
                  <span className="h-px flex-1 bg-slate-200" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {!isPasswordRecovery && (
                <label className="block text-sm font-semibold text-slate-700">
                  Email address
                  <span className="relative mt-2 block">
                    <Mail
                      size={18}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      required
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value)
                        setErrorMessage('')
                      }}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-slate-300 bg-white py-3.5 pl-11 pr-3 text-[15px] font-normal text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-lime-500 focus:ring-4 focus:ring-lime-100"
                    />
                  </span>
                </label>
              )}

              {!isForgotPassword && (
                <label className="block text-sm font-semibold text-slate-700">
                  {isPasswordRecovery ? 'New password' : 'Password'}
                  <span className="relative mt-2 block">
                    <LockKeyhole
                      size={18}
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={isSignUp || isPasswordRecovery ? 'new-password' : 'current-password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value)
                        setErrorMessage('')
                      }}
                      placeholder={isSignUp || isPasswordRecovery ? 'At least 8 characters' : 'Your password'}
                      className="w-full rounded-xl border border-slate-300 bg-white py-3.5 pl-11 pr-12 text-[15px] font-normal text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-lime-500 focus:ring-4 focus:ring-lime-100"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((visible) => !visible)}
                      className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-lime-500"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                  {(isSignUp || isPasswordRecovery) && (
                    <span className="mt-2 block text-xs font-normal text-slate-500">
                      Use at least 8 characters for a stronger password.
                    </span>
                  )}
                </label>
              )}

              {isPasswordRecovery && (
                <label className="block text-sm font-semibold text-slate-700">
                  Confirm new password
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value)
                      setErrorMessage('')
                    }}
                    placeholder="Enter the new password again"
                    className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3.5 text-[15px] font-normal text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-lime-500 focus:ring-4 focus:ring-lime-100"
                  />
                </label>
              )}

              {!isSignUp && !isForgotPassword && !isPasswordRecovery && (
                <div className="-mt-3 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap text-[12.5px] text-slate-600 sm:text-sm">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(event) => setRememberMe(event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 accent-lime-600"
                    />
                    Remember me on this device
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(true)
                      setMessage('')
                      setErrorMessage('')
                      setPassword('')
                    }}
                    className="min-h-11 whitespace-nowrap text-[12.5px] font-semibold sm:text-sm text-[#446108] underline decoration-lime-400 underline-offset-4 hover:text-[#101a2a]"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              {message && (
                <p
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm leading-5 text-emerald-800"
                >
                  {message}
                </p>
              )}

              {errorMessage && (
                <p
                  role="alert"
                  aria-live="assertive"
                  className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm leading-5 text-red-700"
                >
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-4 py-3.5 font-bold text-slate-950 shadow-lg shadow-lime-500/20 transition hover:-translate-y-0.5 hover:bg-lime-300 hover:shadow-xl hover:shadow-lime-500/25 focus:outline-none focus:ring-4 focus:ring-lime-200 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting
                  ? 'Please wait…'
                  : isPasswordRecovery
                    ? 'Save new password'
                    : isForgotPassword
                      ? 'Send reset link'
                      : isSignUp
                        ? 'Create my account'
                        : 'Sign in to SITEPULSE'}
                {!isSubmitting && <ArrowRight size={18} className="transition group-hover:translate-x-0.5" />}
              </button>
            </form>

            <p className="mt-7 text-center text-sm text-slate-500">
              {isPasswordRecovery
                ? 'Having trouble with the reset link?'
                : isForgotPassword
                  ? 'Remember your password?'
                  : isSignUp
                    ? 'Already have an account?'
                    : 'New to SITEPULSE?'}{' '}
              <button
                type="button"
                onClick={() => {
                  if (isPasswordRecovery) {
                    exitPasswordRecovery()
                  } else if (isForgotPassword) {
                    switchMode(false)
                  } else {
                    switchMode(!isSignUp)
                  }
                }}
                className="min-h-11 font-bold text-[#446108] underline decoration-lime-400 decoration-2 underline-offset-4 hover:text-[#101a2a]"
              >
                {isPasswordRecovery || isForgotPassword
                  ? 'Back to sign in'
                  : isSignUp
                    ? 'Sign in'
                    : 'Create an account'}
              </button>
            </p>

            <div className="mt-8 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/90 p-3.5">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#5c7b13]" />
              <p className="text-xs leading-5 text-slate-500">
                One place for your projects, daily tasks, crew activity, and site updates. Workspace access is managed by your team’s roles.
              </p>
            </div>

            <p className="mt-3 text-center text-xs leading-5 text-slate-500">
              {isSignUp ? 'By creating an account, you agree to our ' : 'Read our '}
              <a
                href="/terms-and-conditions.html"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#446108] underline decoration-lime-400 underline-offset-4 hover:text-slate-900"
              >
                Terms and Conditions
              </a>
              {isSignUp ? ' and acknowledge our ' : ' and '}
              <a
                href="/privacy-policy.html"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#446108] underline decoration-lime-400 underline-offset-4 hover:text-slate-900"
              >
                Privacy Policy
              </a>
              .
            </p>
          </div>
        </section>
      </section>
    </main>
  )
}

export default AuthScreen
