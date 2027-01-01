import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle, ArrowUp, Bot, CalendarDays, ChevronDown, ClipboardList, Clock, FileText,
  FolderOpen, RotateCcw, Target, Users, X,
} from 'lucide-react'
import emblem from './assets/launch-emblem.png'
import { supabase } from './lib/supabase'

type Message = { role: 'user' | 'assistant'; content: string }

const examples = [
  { text: 'Summarize this project', Icon: FileText },
  { text: 'Which tasks are overdue?', Icon: Clock },
  { text: 'What was recorded today?', Icon: CalendarDays },
  { text: 'What challenges came up this week?', Icon: AlertTriangle },
  { text: 'Who is assigned here?', Icon: Users },
  { text: 'What needs attention?', Icon: Target },
]

function Avatar() {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#04162e]">
      <img src={emblem} alt="" className="h-5 w-5 object-contain" />
    </span>
  )
}

export default function AiAssistant({ organizationId, projects, raised = false }: {
  organizationId: string
  projects: { id: string; name: string }[]
  raised?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [chosen, setChosen] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [question, setQuestion] = useState('')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const projectId = chosen || projects[0]?.id || ''

  useEffect(() => { if (messages.length > 0 || pending) end.current?.scrollIntoView() }, [messages, pending, open])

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
        // Floats above the bottom bar on every page.
        className={`fixed right-4 z-20 h-12 items-center justify-center gap-2 rounded-full px-5 bg-lime-400 text-sm font-bold text-slate-950 shadow-xl ring-2 ring-white hover:bg-lime-300 lg:bottom-24 lg:right-6 lg:h-auto lg:py-3 lg:ring-0 ${raised ? 'bottom-40' : 'bottom-24'} flex`}>
        <Bot size={20} />
        <span>Ask Pulse</span>
      </button>
    )
  }

  const user = 'ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-3xl rounded-br-md bg-[#04162e] px-4 py-3 text-white'
  const bot = 'min-w-0 whitespace-pre-wrap break-words rounded-3xl rounded-tl-md border border-slate-200/70 bg-white px-4 py-3 text-[#04142d] shadow-sm'

  function clearChat() {
    setMessages([])
    setError('')
  }

  return (
    <>
    {/* Dims the page on phones. Tapping it closes the panel. */}
    <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-0 z-40 bg-slate-950/55 sm:hidden" />
    <div role="dialog" aria-label="Site assistant"
      className="fixed inset-x-0 bottom-0 z-40 flex h-[85dvh] flex-col overflow-hidden rounded-t-3xl bg-[#f4f7fc] text-[#04142d] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[640px] sm:max-h-[calc(100dvh-3rem)] sm:w-[400px] sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-2xl">
      <header className="relative shrink-0 overflow-hidden bg-[#04162e] px-4 pb-4 pt-4 text-white">
        <span aria-hidden="true" className="absolute bottom-0 right-0 h-10 w-28 bg-[#8ce600] [clip-path:polygon(100%_0,100%_100%,0_100%)]" />
        <div className="relative flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
            <img src={emblem} alt="" className="h-9 w-9 object-contain" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold leading-tight">SitePulse <span className="text-[#8ce600]">AI</span></h2>
            <p className="text-xs text-slate-300">Answers from your site records</p>
          </div>
          {messages.length > 0 && (
            <button type="button" aria-label="New chat" title="New chat" disabled={Boolean(pending)} onClick={clearChat} className="rounded-full p-2 hover:bg-white/10 disabled:opacity-40">
              <RotateCcw size={20} />
            </button>
          )}
          <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-white/10">
            <X size={22} />
          </button>
        </div>
        <label className="relative mt-3 flex w-fit max-w-full items-center rounded-full bg-white text-[#04142d]">
          <FolderOpen size={17} className="pointer-events-none absolute left-3.5 text-[#2f9e00]" />
          <select value={projectId} disabled={Boolean(pending)} aria-label="Project"
            onChange={(e) => { setChosen(e.target.value); clearChat() }}
            className="min-h-10 max-w-full appearance-none truncate rounded-full bg-transparent pl-10 pr-9 text-[13px] font-bold outline-none">
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3" />
        </label>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm leading-6">
        {messages.length === 0 && !pending && (
          <>
            <div className="text-center">
              <p className="text-lg font-extrabold">How can I help on site?</p>
              <p className="text-[#44557a]">Tap a question or type your own.</p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {examples.map(({ text, Icon }) => (
                <button key={text} type="button" onClick={() => void ask(text)}
                  className="flex flex-col items-start gap-2 rounded-2xl border border-slate-200/70 bg-white p-3 text-left text-[13px] font-bold leading-5 shadow-sm hover:border-[#8ce600] active:scale-[0.98]">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e4fbcb] text-[#2f7d00]">
                    <Icon size={18} />
                  </span>
                  {text}
                </button>
              ))}
            </div>
          </>
        )}
        {messages.map((m, i) =>
          m.role === 'user'
            ? <p key={i} className={user}>{m.content}</p>
            : <div key={i} className="flex items-start gap-2"><Avatar /><p className={bot}>{m.content}</p></div>,
        )}
        {pending && (
          <>
            <p className={user}>{pending}</p>
            <div role="status" className="flex items-start gap-2">
              <Avatar />
              <p className={`${bot} flex items-center gap-2 text-[#44557a]`}>
                <ClipboardList size={16} className="animate-pulse text-[#2f9e00]" />
                Checking your site records...
              </p>
            </div>
          </>
        )}
        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-red-700">{error}</p>}
        <div ref={end} />
      </div>

      <form className="shrink-0 border-t border-slate-200 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3" onSubmit={(e) => { e.preventDefault(); void ask(question) }}>
        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-[#f4f7fc] p-1 focus-within:border-[#8ce600]">
          <input value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)}
            aria-label="Your question" placeholder="Ask about your site..."
            className="min-w-0 flex-1 bg-transparent px-4 py-2 text-base outline-none sm:text-sm" />
          <button type="submit" aria-label="Send" disabled={Boolean(pending) || !question.trim()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#8ce600] disabled:opacity-40">
            <ArrowUp size={21} />
          </button>
        </div>
        <p className="mt-1.5 text-center text-[11px] text-slate-500">AI can make mistakes. Check important details.</p>
      </form>
    </div>
    </>
  )
}
