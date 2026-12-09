import { createClient } from 'npm:@supabase/supabase-js@2'

type WorkspaceRole = 'owner' | 'admin' | 'engineer' | 'viewer'
type AssignableRole = Exclude<WorkspaceRole, 'owner'>
type MemberAction = 'invite' | 'list' | 'change_role' | 'remove'

type MemberRequest = {
  action?: unknown
  organizationId?: unknown
  email?: unknown
  role?: unknown
  memberUserId?: unknown
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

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
  const originValues = configured
    ? configured.split(',')
    : ['http://localhost:5173', 'http://127.0.0.1:5173']

  return new Set(
    originValues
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

function responseHeaders(origin: string | null, allowedOrigins: Set<string>): Headers {
  const headers = new Headers({
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  })

  if (!origin) {
    headers.set('Access-Control-Allow-Origin', '*')
  } else if (allowedOrigins.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
  }

  return headers
}

function jsonResponse(
  origin: string | null,
  allowedOrigins: Set<string>,
  body: Record<string, unknown>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: responseHeaders(origin, allowedOrigins),
  })
}

function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function isAssignableRole(role: unknown): role is AssignableRole {
  return role === 'admin' || role === 'engineer' || role === 'viewer'
}

function isMemberAction(action: unknown): action is MemberAction {
  return action === 'invite' || action === 'list' || action === 'change_role' || action === 'remove'
}

Deno.serve(async (request: Request) => {
  const allowedOrigins = getAllowedOrigins()
  const origin = request.headers.get('Origin')

  if (origin && !allowedOrigins.has(origin)) {
    return new Response('Origin not allowed', { status: 403 })
  }

  if (request.method === 'OPTIONS') {
    return new Response('ok', {
      status: 200,
      headers: responseHeaders(origin, allowedOrigins),
    })
  }

  if (request.method !== 'POST') {
    return jsonResponse(origin, allowedOrigins, { error: 'Use POST for team management.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const publishableKey =
    readDefaultKey('SUPABASE_PUBLISHABLE_KEYS') ??
    Deno.env.get('SUPABASE_ANON_KEY') ??
    ''
  const serviceKey =
    readDefaultKey('SUPABASE_SECRET_KEYS') ??
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ??
    ''

  if (!supabaseUrl || !publishableKey || !serviceKey) {
    console.error('Team-management function is missing Supabase runtime configuration.')
    return jsonResponse(
      origin,
      allowedOrigins,
      { error: 'The team-management service is not configured yet.' },
      500,
    )
  }

  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) {
    return jsonResponse(origin, allowedOrigins, { error: 'Please sign in first.' }, 401)
  }

  let body: MemberRequest
  try {
    body = await request.json() as MemberRequest
  } catch {
    return jsonResponse(origin, allowedOrigins, { error: 'The request body must be valid JSON.' }, 400)
  }

  // Keeping invite as the default preserves compatibility with the first version
  // of the app while the new UI sends action explicitly.
  const action: unknown = body.action ?? 'invite'
  if (!isMemberAction(action)) {
    return jsonResponse(origin, allowedOrigins, { error: 'Choose a valid team action.' }, 400)
  }

  const organizationId =
    typeof body.organizationId === 'string' ? body.organizationId.trim() : ''
  if (!uuidPattern.test(organizationId)) {
    return jsonResponse(origin, allowedOrigins, { error: 'Choose a valid workspace.' }, 400)
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const requestedRole = body.role
  const memberUserId =
    typeof body.memberUserId === 'string' ? body.memberUserId.trim() : ''

  if (action === 'invite') {
    if (!isValidEmail(email)) {
      return jsonResponse(origin, allowedOrigins, { error: 'Enter a valid email address.' }, 400)
    }
    if (!isAssignableRole(requestedRole)) {
      return jsonResponse(origin, allowedOrigins, { error: 'Choose a valid team role.' }, 400)
    }
  }

  if (action === 'change_role') {
    if (!uuidPattern.test(memberUserId)) {
      return jsonResponse(origin, allowedOrigins, { error: 'Choose a valid team member.' }, 400)
    }
    if (!isAssignableRole(requestedRole)) {
      return jsonResponse(origin, allowedOrigins, { error: 'Choose a valid team role.' }, 400)
    }
  }

  if (action === 'remove' && !uuidPattern.test(memberUserId)) {
    return jsonResponse(origin, allowedOrigins, { error: 'Choose a valid team member.' }, 400)
  }

  const callerClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  try {
    // Verify the caller's bearer token with Supabase Auth; never trust a user ID
    // supplied in the request body.
    const { data: userData, error: userError } = await callerClient.auth.getUser()
    const caller = userData.user
    if (userError || !caller) {
      return jsonResponse(origin, allowedOrigins, { error: 'Your session is invalid or expired. Sign in again.' }, 401)
    }

    // The privileged client is used only after authenticating the caller. Every
    // membership check is constrained to the current workspace and user ID.
    const { data: callerMembership, error: membershipError } = await adminClient
      .from('organization_members')
      .select('role')
      .eq('organization_id', organizationId)
      .eq('user_id', caller.id)
      .maybeSingle()

    if (membershipError) {
      console.error('Could not verify caller workspace membership:', membershipError.code)
      return jsonResponse(origin, allowedOrigins, { error: 'Could not verify your workspace access.' }, 500)
    }

    const callerRole = callerMembership?.role
    if (callerRole !== 'owner' && callerRole !== 'admin') {
      return jsonResponse(origin, allowedOrigins, { error: 'Only workspace owners and admins can manage team members.' }, 403)
    }

    if (action === 'list') {
      const { data: members, error: listError } = await adminClient.rpc(
        'sitepulse_list_workspace_members',
        { p_organization_id: organizationId },
      )
      if (listError) {
        console.error('Could not list workspace members:', listError.code)
        return jsonResponse(origin, allowedOrigins, { error: 'Could not load the workspace member list.' }, 500)
      }
      return jsonResponse(origin, allowedOrigins, { ok: true, members: members ?? [] })
    }

    if (action === 'invite') {
      const role = requestedRole as AssignableRole
      if (callerRole === 'admin' && role === 'admin') {
        return jsonResponse(origin, allowedOrigins, { error: 'Only a workspace owner can invite another admin.' }, 403)
      }
      if (caller.email?.toLowerCase() === email) {
        return jsonResponse(origin, allowedOrigins, { error: 'You are already a member of this workspace.' }, 409)
      }

      const addMembership = async (userId: string) => {
        const { data: existingMembership, error: existingMembershipError } = await adminClient
          .from('organization_members')
          .select('user_id')
          .eq('organization_id', organizationId)
          .eq('user_id', userId)
          .maybeSingle()

        if (existingMembershipError) {
          throw new Error('Could not check existing workspace membership.')
        }
        if (existingMembership) return false

        const { error: insertError } = await adminClient
          .from('organization_members')
          .insert({
            organization_id: organizationId,
            user_id: userId,
            role,
          })

        if (insertError?.code === '23505') return false
        if (insertError) {
          console.error('Could not add workspace membership:', insertError.code)
          throw new Error('The invitation was prepared, but workspace access could not be added. Please try again.')
        }
        return true
      }

      // This restricted RPC returns an ID only; it does not expose auth.users
      // to the browser or enumerate every account in the Supabase project.
      const { data: existingUserId, error: lookupError } = await adminClient.rpc(
        'sitepulse_find_user_id_by_email',
        { p_email: email },
      )
      if (lookupError) {
        console.error('Could not look up invited account:', lookupError.code)
        return jsonResponse(origin, allowedOrigins, { error: 'Could not check whether this email already has a SITEPULSE account.' }, 500)
      }

      if (typeof existingUserId === 'string' && existingUserId) {
        const added = await addMembership(existingUserId)
        if (!added) {
          return jsonResponse(origin, allowedOrigins, { error: 'That person is already a member of this workspace.' }, 409)
        }
        return jsonResponse(origin, allowedOrigins, {
          ok: true,
          outcome: 'existing_account_added',
          message: 'This person already has a SITEPULSE account, so they were added to the workspace. Ask them to refresh SITEPULSE to see it.',
        })
      }

      const appUrl = Deno.env.get('SITEPULSE_APP_URL')?.trim()
      const inviteResult = appUrl
        ? await adminClient.auth.admin.inviteUserByEmail(email, { redirectTo: appUrl })
        : await adminClient.auth.admin.inviteUserByEmail(email)

      if (inviteResult.error) {
        console.error('Supabase Auth could not send workspace invite:', {
          code: inviteResult.error.code,
          status: inviteResult.error.status,
        })
        return jsonResponse(
          origin,
          allowedOrigins,
          { error: 'Supabase could not send the invitation. Check the email address and your Auth email settings, then try again.' },
          400,
        )
      }

      const invitedUser = inviteResult.data.user
      if (!invitedUser?.id) {
        return jsonResponse(origin, allowedOrigins, { error: 'Supabase did not return the invited account. Please try again.' }, 502)
      }

      const added = await addMembership(invitedUser.id)
      if (!added) {
        const { error: roleUpdateError } = await adminClient
          .from('organization_members')
          .update({ role })
          .eq('organization_id', organizationId)
          .eq('user_id', invitedUser.id)

        if (roleUpdateError) {
          console.error('Could not assign invited workspace role:', roleUpdateError.code)
          return jsonResponse(
            origin,
            allowedOrigins,
            { error: 'The account was invited, but its workspace role could not be assigned. Please try again.' },
            500,
          )
        }
      }

      return jsonResponse(origin, allowedOrigins, {
        ok: true,
        outcome: 'invitation_sent',
        message: 'Invitation email sent. The person will join this workspace after opening the email link and signing in.',
      })
    }

    const { data: targetMembership, error: targetLookupError } = await adminClient
      .from('organization_members')
      .select('role')
      .eq('organization_id', organizationId)
      .eq('user_id', memberUserId)
      .maybeSingle()

    if (targetLookupError) {
      console.error('Could not verify target member:', targetLookupError.code)
      return jsonResponse(origin, allowedOrigins, { error: 'Could not verify that team member.' }, 500)
    }
    if (!targetMembership) {
      return jsonResponse(origin, allowedOrigins, { error: 'That person is no longer a member of this workspace.' }, 404)
    }
    if (targetMembership.role === 'owner') {
      return jsonResponse(origin, allowedOrigins, { error: 'The workspace owner cannot be changed or removed here.' }, 403)
    }
    if (callerRole === 'admin' && targetMembership.role !== 'engineer' && targetMembership.role !== 'viewer') {
      return jsonResponse(origin, allowedOrigins, { error: 'Admins can manage engineers and viewers only. Ask the workspace owner to manage admins.' }, 403)
    }

    if (action === 'change_role') {
      const nextRole = requestedRole as AssignableRole
      if (callerRole === 'admin' && nextRole === 'admin') {
        return jsonResponse(origin, allowedOrigins, { error: 'Only a workspace owner can assign the admin role.' }, 403)
      }
      if (targetMembership.role === nextRole) {
        return jsonResponse(origin, allowedOrigins, { ok: true, message: 'That member already has this role.' })
      }

      const { error: updateError } = await adminClient
        .from('organization_members')
        .update({ role: nextRole })
        .eq('organization_id', organizationId)
        .eq('user_id', memberUserId)

      if (updateError) {
        console.error('Could not update workspace member role:', updateError.code)
        return jsonResponse(origin, allowedOrigins, { error: 'Could not update that member’s role. Please try again.' }, 500)
      }

      return jsonResponse(origin, allowedOrigins, {
        ok: true,
        message: `Member role changed to ${nextRole}.`,
      })
    }

    if (action === 'remove') {
      const { data: deletedMembership, error: deleteError } = await adminClient
        .from('organization_members')
        .delete()
        .eq('organization_id', organizationId)
        .eq('user_id', memberUserId)
        .select('user_id')
        .maybeSingle()

      if (deleteError) {
        console.error('Could not remove workspace member:', deleteError.code)
        return jsonResponse(origin, allowedOrigins, { error: 'Could not remove that member. Please try again.' }, 500)
      }
      if (!deletedMembership) {
        return jsonResponse(origin, allowedOrigins, { error: 'That person is no longer a member of this workspace.' }, 404)
      }

      return jsonResponse(origin, allowedOrigins, { ok: true, message: 'Member removed from this workspace.' })
    }

    return jsonResponse(origin, allowedOrigins, { error: 'Unsupported team action.' }, 400)
  } catch (error) {
    console.error('Workspace team-management operation failed:', error instanceof Error ? error.message : 'Unknown error')
    return jsonResponse(
      origin,
      allowedOrigins,
      { error: error instanceof Error ? error.message : 'Could not complete the team-management request. Please try again.' },
      500,
    )
  }
})
