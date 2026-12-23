import { createClient } from '@supabase/supabase-js'
import { configured, supabase } from './supabase'
import { localClient } from './localdb'
import type { Role } from './types'

/** Admin creates a team member. Returns an error message or null. */
export async function createMember(email: string, password: string, name: string, role: Role): Promise<string | null> {
  if (!configured) return (await localClient.adminCreateUser({ email, password, name, role }))?.message ?? null
  // 1) pre-approve the email (admin-only table; the DB trigger rejects any signup without an invite)
  const inv = await supabase.from('invites').insert({ email: email.trim().toLowerCase(), full_name: name, role })
  if (inv.error) return inv.error.message
  // 2) create the login with a throw-away client so the admin's own session is untouched
  const tmp = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { error } = await tmp.auth.signUp({ email: email.trim(), password, options: { data: { full_name: name } } })
  if (error) { await supabase.from('invites').delete().eq('email', email.trim().toLowerCase()); return error.message }
  return null
}
