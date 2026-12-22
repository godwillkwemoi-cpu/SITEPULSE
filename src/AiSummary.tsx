import { useState } from 'react'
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
    <section className="mb-5 space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="font-bold">AI report summary</h2>
      <button type="button" onClick={() => void generate()} disabled={busy || data.updates.length === 0}
        className="rounded-xl bg-[#101a2a] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
        {busy ? 'Writing...' : 'Generate summary'}
      </button>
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