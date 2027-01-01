import { useState, type FormEvent } from 'react'
import { CircleCheck, CircleHelp, Info, Lightbulb, MessageSquare, MessageSquareMore, Pencil, Send, TriangleAlert, X } from 'lucide-react'
import { supabase } from './lib/supabase'
import siteArt from './assets/workspace-site.webp'

type FeedbackType = 'bug' | 'idea' | 'question'

type FeedbackButtonProps = {
  page: string
  role: string
  workspaceName: string
  isOnline: boolean
  openSignal?: number
}

const typeOptions = [
  { id: 'bug', label: 'Something is broken', Icon: TriangleAlert },
  { id: 'idea', label: 'I have an idea', Icon: Lightbulb },
  { id: 'question', label: 'Question', Icon: CircleHelp },
] as const

const maxLength = 500

async function errorText(error: unknown, fallback: string): Promise<string> {
  const context = (error as { context?: unknown } | null)?.context
  if (context instanceof Response) {
    const body = (await context.clone().json().catch(() => null)) as { error?: unknown } | null
    if (typeof body?.error === 'string') return body.error
  }
  return fallback
}

function FeedbackButton({ page, role, workspaceName, isOnline, openSignal = 0 }: FeedbackButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  // The phone menu opens this by raising openSignal.
  const [seenSignal, setSeenSignal] = useState(openSignal)
  if (openSignal !== seenSignal) {
    setSeenSignal(openSignal)
    setIsOpen(true)
  }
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
        // On phones it opens from the More menu.
        className="fixed bottom-6 right-6 z-30 hidden min-h-11 items-center gap-2 rounded-full bg-[#101a2a] px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-slate-800 lg:inline-flex"
      >
        <MessageSquare size={17} />
        <span>Feedback</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#04142d]/60 backdrop-blur-[2px]" onClick={close}>
          <div className="flex min-h-full items-center justify-center p-3 sm:p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="feedback-title"
              className="relative w-full max-w-md overflow-hidden rounded-[2rem] bg-white p-4 text-[#04142d] shadow-2xl sm:p-6"
              onClick={(event) => event.stopPropagation()}
            >
              <img src={siteArt} alt="" className="pointer-events-none absolute right-0 top-0 h-32 w-[55%] object-cover object-top opacity-35 [mask-image:radial-gradient(ellipse_at_top_right,black_35%,transparent_75%)]" />
              <span aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-14 w-24 bg-gradient-to-br from-[#5fcf00] to-[#b4f04a] [clip-path:path('M0_0H96C50_4_14_22_0_56Z')]" />
              <span aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 h-28 w-16 bg-gradient-to-t from-[#8ce600]/70 to-transparent [clip-path:polygon(100%_0,100%_100%,0_100%)]" />
              <button
                type="button"
                aria-label="Close"
                onClick={close}
                className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-md hover:bg-slate-100"
              >
                <X size={22} />
              </button>

              <div className="relative flex items-center gap-3.5 pr-10 pt-1">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#e4fbcb] text-[#2f7d00]">
                  <MessageSquareMore size={32} />
                </span>
                <div className="min-w-0">
                  <h2 id="feedback-title" className="text-[22px] font-extrabold leading-tight">Send Feedback</h2>
                  <p className="mt-0.5 text-sm text-[#5a6a92]">Help us improve SitePulse</p>
                </div>
              </div>

              {isSent ? (
                <div className="relative mt-6 space-y-4">
                  <p role="status" className="flex items-start gap-3 rounded-2xl bg-[#e4fbcb] p-4 text-sm font-medium leading-6">
                    <CircleCheck size={22} className="shrink-0 text-[#2f7d00]" />
                    Thank you! Your feedback has been sent. We read every message.
                  </p>
                  <button type="button" onClick={close} className="min-h-14 w-full rounded-full bg-[#8ce600] px-4 py-3 font-extrabold">
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="relative mt-5">
                  <label htmlFor="feedback-message" className="block text-[15px] font-semibold">
                    What happened, or what would help?
                  </label>
                  <div role="group" aria-label="Feedback type" className="mt-3 flex gap-2">
                    {typeOptions.map(({ id, label, Icon }) => {
                      const selected = type === id
                      const Shown = selected ? CircleCheck : Icon
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setType(id)}
                          className={`flex min-h-14 flex-auto items-center justify-center gap-1.5 rounded-full border-2 px-2.5 py-1.5 text-left text-xs font-bold leading-tight max-[379px]:flex-col max-[379px]:gap-1 max-[379px]:rounded-2xl max-[379px]:text-center ${
                            selected ? 'border-[#8ce600] bg-[#04162e] text-white' : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <Shown size={20} className={`shrink-0 ${selected ? 'text-[#8ce600]' : ''}`} />
                          <span className={id === 'bug' ? 'max-w-[5.5rem]' : ''}>{label}</span>
                        </button>
                      )
                    })}
                  </div>

                  <div className="mt-3 rounded-3xl border-2 border-slate-200 bg-white p-3.5 focus-within:border-[#8ce600]">
                    <div className="flex gap-3">
                      <Pencil size={22} className="mt-0.5 shrink-0" />
                      <textarea
                        id="feedback-message"
                        required
                        rows={4}
                        maxLength={maxLength}
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        placeholder="Tell us what you were doing and what went wrong or what you wish it did..."
                        className="w-full resize-none bg-transparent text-base leading-6 outline-none placeholder:text-[#7b88a8]"
                      />
                    </div>
                    <p className="text-right text-xs text-[#7b88a8]">{message.length}/{maxLength}</p>
                  </div>

                  <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-[#5a6a92]">
                    <Info size={20} className="shrink-0" />
                    We use your feedback to make SitePulse better. Your email, workspace and current page are included.
                  </p>

                  {errorMessage && (
                    <p role="alert" className="mt-3 break-words rounded-2xl bg-red-50 p-3 text-sm text-red-700">
                      {errorMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isSending}
                    className="mt-4 flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-[#8ce600] px-4 py-3 text-base font-extrabold hover:bg-[#9bf50f] disabled:opacity-60"
                  >
                    <Send size={21} />
                    {isSending ? 'Sending…' : 'Send Feedback'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default FeedbackButton