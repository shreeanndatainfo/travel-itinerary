import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { localClient } from './localdb'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** true = real Supabase; false = browser-only local mode (no setup needed) */
export const configured = Boolean(url && key)
export const supabase: SupabaseClient = configured
  ? createClient(url!, key!)
  : (localClient as unknown as SupabaseClient)
