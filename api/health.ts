// Health check for UptimeRobot: returns 200 only if the Supabase database answers.

export async function GET() {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return reply('missing env variables', 500);
  }

  try {
    const res = await fetch(`${url}/rest/v1/rpc/health_check`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? reply('ok', 200) : reply(`db error ${res.status}`, 503);
  } catch {
    return reply('db unreachable', 503);
  }
}

function reply(message: string, status: number) {
  return new Response(message, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

// UptimeRobot can check with HEAD instead of GET
export const HEAD = GET;