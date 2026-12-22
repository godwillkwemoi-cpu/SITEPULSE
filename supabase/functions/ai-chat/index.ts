import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: cors });

const IMPROVE = `You help civil engineers write site updates.
Rewrite the rough note in clear, short, professional English.
Use only facts from the note. Never invent quantities, times, names or causes.
Reply with the rewritten note only, in plain text.`;

const REPORT = `You write daily site reports for civil engineers from their site updates.
Use these headings: Summary, Progress, Delays and Issues, Safety.
Use only facts from the updates. Never invent quantities, times, names, causes or weather.
If a heading has nothing, write "None recorded". Use plain text, no markdown.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
  );
  const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return reply({ error: "Please log in" }, 401);

  const { message, mode } = await req.json();
  if (typeof message !== "string" || !message.trim() || message.length > 12000) {
    return reply({ error: "Invalid message" }, 400);
  }

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${Deno.env.get("AI_API_KEY")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/gpt-oss-20b",
      messages: [
        { role: "system", content: mode === "report" ? REPORT : IMPROVE },
        { role: "user", content: message },
      ],
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    console.error(data);
    return reply({ error: "AI request failed" }, 502);
  }
  return reply({ answer: data.choices[0].message.content });
});