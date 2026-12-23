import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import type { Agency } from '../lib/types'
import { APP_NAME } from '../lib/app'

export const emptyAgency: Agency = { id: 1, name: 'Your Travel Agency', tagline: '', address: '', phone: '', email: '', website: '', tax_id: '', logo: '', reg_no: '', operator: '' }
const Ctx = createContext<{ agency: Agency; reload: () => Promise<void> }>({ agency: emptyAgency, reload: async () => {} })
export const useAgency = () => useContext(Ctx)

export function AgencyProvider({ children }: { children: ReactNode }) {
  const [agency, setAgency] = useState<Agency>(emptyAgency)
  const reload = useCallback(async () => {
    const { data } = await supabase.from('agency').select('*').eq('id', 1).single()
    if (data) setAgency(data as Agency)
  }, [])
  useEffect(() => { reload() }, [reload])
  useEffect(() => { document.title = APP_NAME }, [agency.name])
  return <Ctx.Provider value={{ agency, reload }}>{children}</Ctx.Provider>
}

export function Brand({ size = 28 }: { size?: number }) {
  const { agency } = useAgency()
  return (
    <span className="brand">
      {agency.logo ? <img src={agency.logo} alt="" style={{ height: size }} /> : <span>✈️</span>}
      <b>{agency.name}</b>
    </span>
  )
}
