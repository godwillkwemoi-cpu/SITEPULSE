import { createClient } from 'npm:@supabase/supabase-js@2'

const feedbackTypes = ['bug', 'idea', 'question'] as const
type FeedbackType = (typeof feedbackTypes)[number]

const typeLabels: Record<FeedbackType, string> = {
  bug: 'Something is broken',
  idea: 'Idea',
  question: 'Question',
}

function readDefaultKey(variableName: string): string | null {
  const raw = Deno.env.get(variableName)
  if (!raw) return null
  try {
    const keys = JSON.parse(raw) as Record<string, unknown>
    return typeof keys.default === 'string' ? keys.default : null
  } catch {
    return null
  }
}

function getAllowedOrigins(): Set<string> {
  const configured = Deno.env.get('SITEPULSE_ALLOWED_ORIGINS')
  const values = configured
    ? configured.split(',')
    : ['http://localhost:5173', 'http://127.0.0.1:5173']
  return new Set(
    values
      .map((value) => {
        try {
          return new URL(value.trim()).origin
        } catch {
          return ''
        }
      })
      .filter(Boolean),
  )
}

function responseHeaders(origin: string | null, allowed: Set<string>): Headers {
  const headers = new Headers({
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  })
  if (!origin) headers.set('Access-Control-Allow-Origin', '*')
  else if (allowed.has(origin)) headers.set('Access-Control-Allow-Origin', origin)
  return headers
}

function json(origin: string | null, allowed: Set<string>, body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders(origin, allowed) })
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[character]
  })
}

function clip(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

Deno.serve(async (request: Request) => {
  const allowed = getAllowedOrigins()
  const origin = request.headers.get('Origin')

  if (origin && !allowed.has(origin)) return new Response('Origin not allowed', { status: 403 })
  if (request.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: responseHeaders(origin, allowed) })
  }
  if (request.method !== 'POST') return json(origin, allowed, { error: 'Use POST.' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const publishableKey =
    readDefaultKey('SUPABASE_PUBLISHABLE_KEYS') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceKey =
    readDefaultKey('SUPABASE_SECRET_KEYS') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  const resendKey = Deno.env.get('RESEND_API_KEY') ?? ''
  const toEmail = Deno.env.get('FEEDBACK_TO_EMAIL') ?? ''

  if (!supabaseUrl || !publishableKey || !serviceKey) {
    console.error('Feedback function is missing Supabase configuration.')
    return json(origin, allowed, { error: 'Feedback is not configured yet.' }, 500)
  }

  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) {
    return json(origin, allowed, { error: 'Please sign in first.' }, 401)
  }

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return json(origin, allowed, { error: 'The request must be valid JSON.' }, 400)
  }

  const type = body.type as FeedbackType
  if (!feedbackTypes.includes(type)) {
    return json(origin, allowed, { error: 'Choose a feedback type.' }, 400)
  }
  const message = clip(body.message, 2000)
  if (message.length < 5) {
    return json(origin, allowed, { error: 'Please write a little more (at least 5 characters).' }, 400)
  }

  const callerClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  try {
    const { data: userData, error: userError } = await callerClient.auth.getUser()
    const caller = userData.user
    if (userError || !caller) {
      return json(origin, allowed, { error: 'Your session expired. Sign in again.' }, 401)
    }

    // Simple abuse guard: at most 10 messages per hour per person.
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const { count, error: countError } = await adminClient
      .from('feedback')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', caller.id)
      .gte('created_at', since)
    if (countError) {
      console.error('Could not check feedback rate:', countError.code)
      return json(origin, allowed, { error: 'Could not send feedback. Please try again.' }, 500)
    }
    if ((count ?? 0) >= 10) {
      return json(origin, allowed, { error: 'You have sent a lot of feedback this hour. Please try again later.' }, 429)
    }

    const row = {
      user_id: caller.id,
      user_email: caller.email ?? null,
      workspace_name: clip(body.workspaceName, 160) || null,
      role: clip(body.role, 40) || null,
      type,
      message,
      page: clip(body.page, 60) || null,
      is_online: typeof body.isOnline === 'boolean' ? body.isOnline : null,
      installed_app: typeof body.installedApp === 'boolean' ? body.installedApp : null,
      user_agent: clip(body.userAgent, 400) || null,
    }

    const { error: insertError } = await adminClient.from('feedback').insert(row)
    if (insertError) {
      console.error('Could not save feedback:', insertError.code)
      return json(origin, allowed, { error: 'Could not save your feedback. Please try again.' }, 500)
    }

    // The feedback is saved. Emailing is best effort.
    let emailed = false
    if (resendKey && toEmail) {
      const subject = `[SitePulse] ${typeLabels[type]}: ${message.slice(0, 60)}${message.length > 60 ? '...' : ''}`
      const detail = (label: string, value: string | boolean | null) =>
        `<tr><td style="padding:2px 12px 2px 0;color:#64748b">${label}</td><td>${escapeHtml(String(value ?? '-'))}</td></tr>`
      const html = `
        <div style="font-family:Arial,sans-serif;max-width:560px">
          <h2 style="margin:0 0 4px">${escapeHtml(typeLabels[type])}</h2>
          <p style="margin:0 0 16px;color:#64748b">New feedback from SitePulse</p>
          <div style="white-space:pre-wrap;border-left:4px solid #62e600;background:#f8fafc;padding:12px 14px;border-radius:6px">${escapeHtml(message)}</div>
          <table style="margin-top:16px;font-size:13px">
            ${detail('From', row.user_email)}
            ${detail('Workspace', row.workspace_name)}
            ${detail('Role', row.role)}
            ${detail('Page', row.page)}
            ${detail('Online', row.is_online)}
            ${detail('Installed app', row.installed_app)}
            ${detail('Device', row.user_agent)}
          </table>
          <p style="margin-top:16px;font-size:12px;color:#94a3b8">Reply to this email to answer them directly.</p>
        </div>`

      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: Deno.env.get('FEEDBACK_FROM_EMAIL') ?? 'SitePulse <onboarding@resend.dev>',
            to: [toEmail],
            reply_to: caller.email ?? undefined,
            subject,
            html,
          }),
        })
        emailed = response.ok
        if (!response.ok) console.error('Resend rejected the email:', response.status)
      } catch (error) {
        console.error('Could not reach Resend:', error instanceof Error ? error.message : 'unknown')
      }
    }

    return json(origin, allowed, { ok: true, emailed })
  } catch (error) {
    console.error('Feedback failed:', error instanceof Error ? error.message : 'unknown')
    return json(origin, allowed, { error: 'Could not send feedback. Please try again.' }, 500)
  }
})