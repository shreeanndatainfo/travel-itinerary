import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Brand, useAgency } from '../auth/AgencyContext'

export default function Login() {
  const { signIn, signUp } = useAuth()
  const { agency } = useAgency()
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr(null); setInfo('')
    const m = mode === 'in' ? await signIn(email, password) : await signUp(email, password, name)
    if (m) setErr(m)
    else if (mode === 'up') setInfo('Account created. If email confirmation is on, check your inbox, then sign in. An admin must approve new members.')
    setBusy(false)
  }

  return (
    <div className="auth">
      <form onSubmit={submit} className="card">
        <h1><Brand size={40} /></h1>
        {agency.tagline && <p className="muted">{agency.tagline}</p>}
        <h2>{mode === 'in' ? 'Sign in' : 'Create account'}</h2>
        {mode === 'up' && <input placeholder="Full name" value={name} onChange={e => setName(e.target.value)} required />}
        <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
        <input type="password" placeholder="Password (min 6)" minLength={6} value={password} onChange={e => setPassword(e.target.value)} required />
        {err && <p className="error">{err}</p>}
        {info && <p className="ok">{info}</p>}
        <button disabled={busy}>{mode === 'in' ? 'Sign in' : 'Sign up'}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(null); setInfo('') }}>
          {mode === 'in' ? 'Need an account? Sign up' : 'Have an account? Sign in'}
        </button>
      </form>
    </div>
  )
}
