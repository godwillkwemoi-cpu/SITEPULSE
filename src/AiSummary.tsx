import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { supabase } from './lib/supabase'

type Props = {
  data: {
    periodLabel: string
    projectNameById: Record<string, string>
    updates: { text: string; type: string; createdAt: string; projectId: string }[]
  }
  approved: boolean
  onApprove: (text: string) => void
}

export default function AiSummary({ data, approved, onApprove }: Props) {
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function generate() {
    setError('')
    if (!navigator.onLine) return setError('AI needs internet.')
    const notes = data.updates.map((u) =>
      `- ${new Date(u.createdAt).toLocaleDateString()} | ${data.projectNameById[u.projectId] ?? 'Project'} | ${u.type}: ${u.text}`,
    )
    const message = `Period: ${data.periodLabel}\nUpdates:\n${notes.join('\n')}`
    if (message.length > 12000) return setError('Too many updates. Choose a shorter period or one project.')

    setBusy(true)
    const result = await supabase.functions.invoke('ai-chat', { body: { message, mode: 'report' } })
    setBusy(false)
    if (result.error) return setError('AI failed, try again.')
    setDraft(result.data.answer)
    onApprove('')
  }

  return (
    <section className="mb-3 space-y-2 rounded-2xl border border-dashed border-lime-600/50 bg-white p-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="pl-1 text-sm font-bold">AI summary <span className="font-normal text-slate-500">(optional)</span></h2>
        <button type="button" onClick={() => void generate()} disabled={busy || data.updates.length === 0}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#101a2a] px-4 text-sm font-semibold text-white disabled:opacity-50">
          <Sparkles size={16} className="text-lime-400" />
          {busy ? 'Writing...' : 'Generate'}
        </button>
      </div>
      {data.updates.length === 0 && <p className="text-sm text-slate-500">No site updates for this project and period yet.</p>}
      {error && <p className="text-sm text-red-700">{error}</p>}
      {draft && (
        <>
          <textarea rows={12} value={draft} disabled={busy}
            onChange={(e) => { setDraft(e.target.value); onApprove('') }}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm" />
          <button type="button" onClick={() => onApprove(draft.trim())} disabled={approved || busy || !draft.trim()}
            className="rounded-xl bg-lime-400 px-4 py-2 text-sm font-bold disabled:opacity-60">
            {approved ? 'Approved, added to PDF' : 'Approve for PDF'}
          </button>
        </>
      )}
    </section>
  )
}