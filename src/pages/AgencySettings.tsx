import { useState } from 'react'
import { ImagePlus, Save } from 'lucide-react'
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
    <div className="card" style={{ display: 'grid', gap: 20, maxWidth: 860 }}>
      <div className="row" style={{ gap: 18 }}>
        {f.logo ? <img src={f.logo} alt="logo" className="logo-prev" /> : <div className="logo-prev empty">No logo</div>}
        <div style={{ display: 'grid', gap: 6 }}>
          <label className="secondary" style={{ cursor: 'pointer', display: 'inline-flex', gap: 7, alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 14px', fontWeight: 600, color: 'var(--ink)', background: '#fff' }}>
            <ImagePlus size={16} />Upload logo<input type="file" accept="image/*" hidden onChange={e => pick(e.target.files?.[0])} />
          </label>
          {f.logo && <button className="link danger" onClick={() => set({ logo: '' })}>Remove logo</button>}
        </div>
      </div>
      <div className="form-grid">{field('name', 'Agency name')}{field('tagline', 'Tagline', 'Your journey, our passion')}</div>
      <div className="form-grid">
        {field('reg_no', 'Registration line', 'Govt. Tourism Regn. No. …')}{field('operator', 'Tour operator / contact person')}
        {field('phone', 'Phone')}{field('email', 'Email')}{field('website', 'Website')}{field('tax_id', 'GST / tax / license no.')}
      </div>
      <label className="field">Address<textarea rows={3} value={f.address} onChange={e => set({ address: e.target.value })} /></label>
      <div className="row"><button onClick={save}><Save size={16} />Save agency details</button><span className={msg === 'Saved' ? 'ok' : 'error'}>{msg}</span></div>
    </div>
  )
}
