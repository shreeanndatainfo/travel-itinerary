import { useState } from 'react'
import { CalendarCheck, FileText, Plane, ShieldCheck } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { useAgency } from '../auth/AgencyContext'
import { APP_NAME } from '../lib/app'

export default function Login() {
  const { signIn, signUp, needsSetup } = useAuth()
  const { agency } = useAgency()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    const m = needsSetup ? await signUp(email, password, name) : await signIn(email, password)
    if (m) setErr(m)
    setBusy(false)
  }

  return (
    <div className="auth">
      <section className="auth-art">
        <div className="side-brand" style={{ border: 'none', padding: 0 }}>
          <span className="mark">{agency.logo ? <img src={agency.logo} alt="" /> : <Plane size={20} />}</span>
          <div><b>{agency.name}</b>{agency.tagline && <small>{agency.tagline}</small>}</div>
        </div>
        <div>
          <h1>{APP_NAME}</h1>
          <p>Plan journeys, price them accurately and send polished proposals to your guests, all from one workspace.</p>
          <ul>
            <li><span><CalendarCheck size={18} /></span>Day-wise itineraries with hotels, highlights and stays</li>
            <li><span><FileText size={18} /></span>Branded client proposals, ready to save as PDF</li>
            <li><span><ShieldCheck size={18} /></span>Admin-controlled team access and rate masters</li>
          </ul>
        </div>
        <small style={{ color: '#8fb0e0' }}>{[agency.phone, agency.email, agency.website].filter(Boolean).join('  ·  ')}</small>
      </section>
      <section className="auth-form">
        <form onSubmit={submit}>
          <div>
            <h2>{needsSetup ? 'Set up your workspace' : 'Welcome back'}</h2>
            <p className="muted" style={{ margin: '6px 0 0' }}>{needsSetup ? 'Create the administrator account. Sign-ups close afterwards.' : 'Sign in to continue.'}</p>
          </div>
          {needsSetup && <label className="field">Full name<input value={name} onChange={e => setName(e.target.value)} required /></label>}
          <label className="field">Email<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          <label className="field">Password<input type="password" autoComplete={needsSetup ? 'new-password' : 'current-password'} minLength={6} value={password} onChange={e => setPassword(e.target.value)} required /></label>
          {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
          <button disabled={busy}>{needsSetup ? 'Create admin account' : 'Sign in'}</button>
          {!needsSetup && <p className="muted" style={{ margin: 0, fontSize: '.82rem' }}>Accounts are created by your administrator.</p>}
        </form>
      </section>
    </div>
  )
}
