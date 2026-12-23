import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAgency } from '../auth/AgencyContext'
import type { Agency } from '../lib/types'

// shrink logo to <=300px and store as PNG data URL (keeps it small, no file storage needed)
const toDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const img = new Image()
  img.onload = () => {
    const k = Math.min(1, 300 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    resolve(c.toDataURL('image/png'))
  }
  img.onerror = () => reject(new Error('Could not read that image'))
  img.src = URL.createObjectURL(file)
})

export default function AgencySettings() {
  const { agency, reload } = useAgency()
  const [f, setF] = useState<Agency>(agency)
  const [msg, setMsg] = useState('')
  const set = (p: Partial<Agency>) => { setF({ ...f, ...p }); setMsg('') }

  const pick = async (file?: File) => {
    if (!file) return
    try { set({ logo: await toDataUrl(file) }) } catch (e) { setMsg((e as Error).message) }
  }
  const save = async () => {
    const { id: _id, ...rest } = f
    const { error } = await supabase.from('agency').update(rest).eq('id', 1)
    if (error) setMsg(error.message); else { await reload(); setMsg('Saved') }
  }
  const field = (k: keyof Agency, label: string, ph = '') => (
    <label className="field">{label}
      <input value={String(f[k] ?? '')} placeholder={ph} onChange={e => set({ [k]: e.target.value } as Partial<Agency>)} />
    </label>
  )

  return (
    <div className="card">
      <div className="row">
        {f.logo ? <img src={f.logo} alt="logo" className="logo-prev" /> : <div className="logo-prev empty">No logo</div>}
        <div>
          <input type="file" accept="image/*" onChange={e => pick(e.target.files?.[0])} />
          {f.logo && <button className="link danger" onClick={() => set({ logo: '' })}>Remove logo</button>}
        </div>
      </div>
      {field('name', 'Agency name')}
      {field('tagline', 'Tagline', 'Your journey, our passion')}
      <label className="field">Address
        <textarea rows={3} value={f.address} onChange={e => set({ address: e.target.value })} />
      </label>
      <div className="row">
        {field('reg_no', 'Registration line (shown under name)', 'Govt. Tourism Regn. No. ...')}{field('operator', 'Tour operator / contact person')}
        {field('phone', 'Phone')}{field('email', 'Email')}{field('website', 'Website')}{field('tax_id', 'GST / Tax / License no.')}
      </div>
      <div className="row"><button onClick={save}>Save agency details</button><span className="muted">{msg}</span></div>
    </div>
  )
}
