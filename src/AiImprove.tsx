import { useState } from "react";
import { Sparkles } from "lucide-react";
import { supabase } from "./lib/supabase";

export default function AiImprove({ text, onAccept }: { text: string; onAccept: (t: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  async function improve() {
    if (!navigator.onLine) return setError("AI needs internet.");
    setBusy(true);
    setError("");
    const { data, error } = await supabase.functions.invoke("ai-chat", { body: { message: text } });
    setBusy(false);
    if (error) return setError("AI failed, try again.");
    setDraft(data.answer);
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={improve} disabled={busy || !text.trim()}
        className="inline-flex items-center gap-2 rounded-xl border border-lime-400/40 bg-[#101a2a] px-4 py-2.5 text-sm font-semibold text-white transition hover:border-lime-400 disabled:opacity-50">
        <Sparkles size={16} className="text-lime-400" />
        {busy ? "Improving..." : "Improve with AI"}
      </button>
      {error && <p className="text-sm text-red-700">{error}</p>}
      {draft && (
        <div className="space-y-2">
          <textarea rows={6} value={draft} onChange={(e) => setDraft(e.target.value)}
            className="w-full rounded-xl border border-lime-400 p-3 text-sm" />
          <button type="button" onClick={() => { onAccept(draft); setDraft(""); }}
            className="mr-2 rounded-xl bg-lime-400 px-4 py-2 text-sm font-bold">Use this</button>
          <button type="button" onClick={() => setDraft("")}
            className="rounded-xl px-4 py-2 text-sm">Cancel</button>
        </div>
      )}
    </div>
  );
}