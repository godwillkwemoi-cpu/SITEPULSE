import { useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import { Building2 } from 'lucide-react'

type OrganizationSetupProps = {
  onCreated: () => void
}

function OrganizationSetup({ onCreated }: OrganizationSetupProps) {
  const [name, setName] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')

    const organizationName = name.trim()
    if (organizationName.length < 2) {
      setErrorMessage('Enter a workspace name with at least 2 characters.')
      return
    }

    setIsSubmitting(true)

    try {
      const { error } = await supabase.rpc('create_organization', {
        p_name: organizationName,
      })

      if (error) throw error

      onCreated()
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Could not create the workspace. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f4f0] px-5 py-10">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-100 text-lime-800">
          <Building2 size={24} />
        </div>

        <h1 className="text-2xl font-bold text-slate-900">
          Create your workspace
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Give your company or project team a name. Your account will become
          the workspace owner.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-slate-700">
            Workspace name
            <input
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Kijani Civil Works"
              className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal outline-none focus:border-lime-500 focus:ring-2 focus:ring-lime-100"
            />
          </label>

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
            className="w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Creating workspace…' : 'Create workspace'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default OrganizationSetup