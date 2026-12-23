import { HashRouter, Link, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { configured } from './lib/supabase'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import TripEditor from './pages/TripEditor'
import Admin from './pages/Admin'
import { AgencyProvider, Brand } from './auth/AgencyContext'
import { APP_NAME } from './lib/app'

function Shell() {
  const { session, profile, loading, signOut } = useAuth()
  if (loading) return <p className="center">Loading…</p>
  if (!session) return <Login />
  if (!profile) return <p className="center">Profile not found. Run supabase/schema.sql, then sign up again. <button onClick={signOut}>Sign out</button></p>
  if (!profile.active) {
    return (
      <div className="center card">
        <h2>Account disabled</h2>
        <p>Your account ({profile.email}) has been deactivated. Contact your administrator.</p>
        <button onClick={signOut}>Sign out</button>
      </div>
    )
  }
  return (
    <>
      {!configured && <div className="banner">Local demo mode: data is stored only in this browser. Add Supabase keys in .env for a shared team (see README).</div>}
      <nav className="nav">
        <Link to="/">✈️ {APP_NAME}</Link>
        <Brand size={22} />
        {profile.role === 'admin' && <Link to="/admin">Admin</Link>}
        <span className="spacer" />
        <span className="muted">{profile.full_name || profile.email} · {profile.role === 'admin' ? 'Admin' : 'Team member'}</span>
        <button className="link" onClick={signOut}>Sign out</button>
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/trip/:id" element={<TripEditor />} />
          <Route path="/admin" element={profile.role === 'admin' ? <Admin /> : <Navigate to="/" />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </>
  )
}

export default function App() {
  return <HashRouter><AgencyProvider><AuthProvider><Shell /></AuthProvider></AgencyProvider></HashRouter>
}
