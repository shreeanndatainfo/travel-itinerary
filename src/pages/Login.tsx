import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { APP_NAME } from '../lib/app'
import { Brand, useAgency } from '../auth/AgencyContext'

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
      <form onSubmit={submit} className="card">
        <h1>✈️ {APP_NAME}</h1>
        <Brand size={36} />
        {agency.tagline && <p className="muted">{agency.tagline}</p>}
        <h2>{needsSetup ? 'Create the administrator account' : 'Sign in'}</h2>
        {needsSetup && <input placeholder="Full name" value={name} onChange={e => setName(e.target.value)} required />}
        <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
        <input type="password" placeholder="Password (min 6)" minLength={6} value={password} onChange={e => setPassword(e.target.value)} required />
        {err && <p className="error">{err}</p>}
        <button disabled={busy}>{needsSetup ? 'Create admin account' : 'Sign in'}</button>
        {!needsSetup && <p className="muted">Accounts are created by your administrator.</p>}
      </form>
    </div>
  )
}
