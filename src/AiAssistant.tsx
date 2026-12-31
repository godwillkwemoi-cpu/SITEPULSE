import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Bot, X } from 'lucide-react'
import { supabase } from './lib/supabase'

type Message = { role: 'user' | 'assistant'; content: string }

const examples = [
  'Summarize this project',
  'Which tasks are overdue?',
  'What was recorded today?',
  'What challenges came up this week?',
  'Who is assigned here?',
  'What needs attention?',
]

export default function AiAssistant({ organizationId, projects, raised = false, openSignal = 0, hideOnPhone = false }: {
  openSignal?: number
  hideOnPhone?: boolean
  raised?: boolean
  organizationId: string
  projects: { id: string; name: string }[]
}) {
  const [open, setOpen] = useState(false)
  // A card on the page opens the assistant by raising openSignal.
  const [seenSignal, setSeenSignal] = useState(openSignal)
  if (openSignal !== seenSignal) {
    setSeenSignal(openSignal)
    setOpen(true)
  }
  const [chosen, setChosen] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [question, setQuestion] = useState('')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const projectId = chosen || projects[0]?.id || ''

  useEffect(() => { end.current?.scrollIntoView() }, [messages, pending, open])

  async function ask(text: string) {
    if (!text.trim() || pending || !projectId) return
    if (!navigator.onLine) return setError('AI needs internet.')
    setError('')
    setPending(text)
    setQuestion('')
    const { data, error } = await supabase.functions.invoke('ai-assistant', {
      body: {
        organizationId,
        projectId,
        question: text,
        history: messages,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    })
    setPending('')
    if (error) {
      setQuestion(text)
      const details = await (error as { context?: Response }).context?.json?.().catch(() => null)
      return setError(details?.error ?? 'AI failed, try again.')
    }
    setMessages([...messages, { role: 'user', content: text }, { role: 'assistant', content: data.answer }])
  }

  if (projects.length === 0) return null

  if (!open) {
    return (
                  <button type="button" onClick={() => setOpen(true)}
        aria-label="Ask Pulse"
        // Floats above the bottom bar on phones. It sits higher where a page has its own bar.
        className={`fixed right-4 z-20 h-12 items-center justify-center gap-2 rounded-full px-5 bg-lime-400 text-sm font-bold text-slate-950 shadow-xl ring-2 ring-white hover:bg-lime-300 lg:bottom-24 lg:right-6 lg:h-auto lg:py-3 lg:ring-0 ${raised ? 'bottom-40' : 'bottom-24'} ${hideOnPhone ? 'hidden lg:flex' : 'flex'}`}>
        <Bot size={20} />
        <span>Ask Pulse</span>
      </button>
    )
  }

  const user = 'ml-10 rounded-2xl rounded-br-md bg-[#101a2a] p-3 text-white'
  const bot = 'mr-6 whitespace-pre-wrap rounded-2xl rounded-bl-md border border-slate-200 bg-white p-3 text-slate-800'

  return (
    <div role="dialog" aria-label="Site assistant"
      className="fixed inset-x-0 bottom-0 z-40 flex h-[85dvh] flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-slate-50 shadow-2xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[600px] sm:max-h-[calc(100dvh-3rem)] sm:w-[400px] sm:rounded-3xl">
      <header className="space-y-3 bg-[#101a2a] p-4 text-white">
        <div className="flex items-center justify-between">
                    <h2 className="font-bold">Pulse Assistant</h2>
          <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-white/10">
            <X size={20} />
          </button>
        </div>
        <select value={projectId} disabled={Boolean(pending)} aria-label="Project"
          onChange={(e) => { setChosen(e.target.value); setMessages([]); setError('') }}
          className="w-full rounded-xl border border-white/20 bg-[#101a2a] px-3 py-2 text-sm">
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm leading-6">
        {messages.length === 0 && !pending && (
          <div className="space-y-2">
            <p className="text-slate-500">Ask about this project, or pick a question.</p>
            {examples.map((e) => (
              <button key={e} type="button" onClick={() => void ask(e)}
                className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left font-medium text-slate-800 hover:border-lime-500">
                {e}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) => <p key={i} className={m.role === 'user' ? user : bot}>{m.content}</p>)}
        {pending && (
          <>
            <p className={user}>{pending}</p>
            <p className={`${bot} animate-pulse`}>Checking your site records...</p>
          </>
        )}
        {error && <p className="text-red-700">{error}</p>}
        <div ref={end} />
      </div>

      <form className="flex gap-2 border-t border-slate-200 bg-white p-3" onSubmit={(e) => { e.preventDefault(); void ask(question) }}>
        <input value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about your site"
          className="min-w-0 flex-1 rounded-full border border-slate-200 px-4 py-2.5 text-base outline-none focus:border-lime-500 sm:text-sm" />
        <button type="submit" aria-label="Send" disabled={Boolean(pending) || !question.trim()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-400 text-slate-950 disabled:opacity-40">
          <ArrowUp size={20} />
        </button>
      </form>
    </div>
  )
}