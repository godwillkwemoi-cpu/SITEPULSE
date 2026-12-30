import { useState, type FormEvent } from 'react'
import { MessageSquare, X } from 'lucide-react'
import { supabase } from './lib/supabase'

type FeedbackType = 'bug' | 'idea' | 'question'

type FeedbackButtonProps = {
  page: string
  role: string
  workspaceName: string
  isOnline: boolean
  compact?: boolean
}

const typeOptions: Array<{ id: FeedbackType; label: string }> = [
  { id: 'bug', label: 'Something is broken' },
  { id: 'idea', label: 'I have an idea' },
  { id: 'question', label: 'Question' },
]

async function errorText(error: unknown, fallback: string): Promise<string> {
  const context = (error as { context?: unknown } | null)?.context
  if (context instanceof Response) {
    const body = (await context.clone().json().catch(() => null)) as { error?: unknown } | null
    if (typeof body?.error === 'string') return body.error
  }
  return fallback
}

function FeedbackButton({ page, role, workspaceName, isOnline, compact }: FeedbackButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [type, setType] = useState<FeedbackType>('bug')
  const [message, setMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isSent, setIsSent] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  function close() {
    if (isSending) return
    setIsOpen(false)
    setIsSent(false)
    setErrorMessage('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')

    if (!navigator.onLine) {
      setErrorMessage('You are offline. Connect to the internet to send feedback.')
      return
    }
    if (message.trim().length < 5) {
      setErrorMessage('Please write a little more (at least 5 characters).')
      return
    }

    setIsSending(true)
    try {
      const { error } = await supabase.functions.invoke('submit-feedback', {
        body: {
          type,
          message: message.trim(),
          page,
          role,
          workspaceName,
          isOnline,
          installedApp: window.matchMedia?.('(display-mode: standalone)').matches ?? false,
          userAgent: navigator.userAgent,
        },
      })
      if (error) throw error
      setMessage('')
      setIsSent(true)
    } catch (error) {
      setErrorMessage(await errorText(error, 'Could not send your feedback. Please try again.'))
    } finally {
      setIsSending(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Feedback"
        // Compact: an icon in the top bar on phones, so it covers nothing.
        className={`fixed z-30 inline-flex items-center gap-2 rounded-full bg-[#101a2a] text-sm font-semibold text-white hover:bg-slate-800 lg:bottom-6 lg:right-6 lg:top-auto lg:h-auto lg:w-auto lg:min-h-11 lg:px-4 lg:py-2.5 lg:shadow-lg ${
          compact ? 'right-28 top-3 h-10 w-10 justify-center' : 'bottom-24 right-4 min-h-11 px-4 py-2.5 shadow-lg'
        }`}
      >
        <MessageSquare size={17} />
        <span className={compact ? 'hidden lg:inline' : ''}>Feedback</span>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-3 sm:items-center sm:p-4"
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="feedback-title"
            className="max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="feedback-title" className="text-lg font-bold sm:text-xl">
                Send feedback
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={close}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {isSent ? (
              <div className="space-y-4">
                <p className="rounded-xl bg-lime-50 p-4 text-sm leading-6 text-lime-900">
                  Thank you! Your feedback has been sent. We read every message.
                </p>
                <button
                  type="button"
                  onClick={close}
                  className="min-h-11 w-full rounded-xl bg-[#101a2a] px-4 py-3 font-semibold text-white hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div role="group" aria-label="Feedback type" className="flex flex-wrap gap-2">
                  {typeOptions.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={type === option.id}
                      onClick={() => setType(option.id)}
                      className={`min-h-11 rounded-full px-4 py-2 text-sm font-semibold ${
                        type === option.id
                          ? 'bg-[#314b3d] text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                <label className="block text-sm font-medium">
                  What happened, or what would help?
                  <textarea
                    required
                    rows={5}
                    maxLength={2000}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder="Tell us what you were doing and what went wrong or what you wish it did."
                    className="mt-2 w-full rounded-xl border border-slate-300 p-3 text-base font-normal leading-6 sm:text-sm"
                  />
                </label>

                <p className="text-xs leading-5 text-slate-500">
                  We include your email, workspace and the page you are on, so we can reply and
                  fix things faster. We only use this to improve SitePulse.
                </p>

                {errorMessage && (
                  <p role="alert" className="break-words rounded-xl bg-red-50 p-3 text-sm text-red-700">
                    {errorMessage}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSending}
                  className="min-h-11 w-full rounded-xl bg-lime-400 px-4 py-3 font-bold text-slate-950 hover:bg-lime-300 disabled:opacity-60"
                >
                  {isSending ? 'Sending…' : 'Send feedback'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}

export default FeedbackButton