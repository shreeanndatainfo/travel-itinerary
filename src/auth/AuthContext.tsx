import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { configured, supabase } from '../lib/supabase'
import { localClient } from '../lib/localdb'
import type { Profile } from '../lib/types'

interface Ctx {
  session: Session | null
  profile: Profile | null
  loading: boolean
  /** local demo mode only, before any account exists: show the create-admin screen */
  needsSetup: boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (email: string, password: string, name: string) => Promise<string | null>
  signOut: () => Promise<void>
  refresh: () => Promise<void>
}
const AuthCtx = createContext<Ctx>(null!)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); return }
    const { data } = await supabase.from('profiles').select('*').eq('id', s.user.id).single()
    setProfile((data as Profile) ?? null)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await loadProfile(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      // defer: don't call supabase inside the auth callback
      setTimeout(() => loadProfile(s), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  const value: Ctx = {
    session, profile, loading,
    needsSetup: !configured && !localClient.hasUsers(),
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return error?.message ?? null
    },
    signUp: async (email, password, name) => {
      const { error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } })
      return error?.message ?? null
    },
    signOut: async () => { await supabase.auth.signOut() },
    refresh: () => loadProfile(session),
  }
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}
