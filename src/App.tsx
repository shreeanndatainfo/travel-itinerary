import { HashRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { BedDouble, Briefcase, Building2, Bus, Camera, FileStack, LayoutTemplate, LogOut, MapPinned, Plane, Route as RouteIcon, Tags, UtensilsCrossed, Users } from 'lucide-react'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { AgencyProvider, useAgency } from './auth/AgencyContext'
import { configured } from './lib/supabase'
import { APP_NAME } from './lib/app'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import TripEditor from './pages/TripEditor'
import Admin from './pages/Admin'
import PlanEditor from './pages/PlanEditor'

const initials = (s: string) => s.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || '?'

function Shell() {
  const { session, profile, loading, signOut } = useAuth()
  const { agency } = useAgency()
  if (loading) return <p className="center muted">Loading…</p>
  if (!session) return <Login />
  if (!profile) return <p className="center">Profile not found. Run supabase/schema.sql, then sign in again. <button onClick={signOut}>Sign out</button></p>
  if (!profile.active) {
    return (
      <div className="center card">
        <h2>Account disabled</h2>
        <p className="muted">Your account ({profile.email}) has been deactivated. Contact your administrator.</p>
        <button onClick={signOut}>Sign out</button>
      </div>
    )
  }
  const isAdmin = profile.role === 'admin'
  const link = (to: string, icon: React.ReactNode, label: string, end = false) => (
    <NavLink to={to} end={end} className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>{icon}{label}</NavLink>
  )
  return (
    <div className="app">
      <aside className="side">
        <div className="side-brand">
          <span className="mark">{agency.logo ? <img src={agency.logo} alt="" /> : <Plane size={20} />}</span>
          <div><b>{agency.name}</b><small>{APP_NAME}</small></div>
        </div>
        {link('/', <Briefcase size={18} />, 'Trips', true)}
        {isAdmin && <>
          <div className="side-group">Administration</div>
          {link('/admin/agency', <Building2 size={18} />, 'Agency profile')}
          {link('/admin/team', <Users size={18} />, 'Team members')}
          {link('/admin/addons', <Tags size={18} />, 'Add-ons & rates')}
          {link('/admin/masters', <LayoutTemplate size={18} />, 'Page layouts')}
          <div className="side-group">Master data</div>
          {link('/admin/destination', <MapPinned size={18} />, 'Destinations')}
          {link('/admin/template', <FileStack size={18} />, 'Itinerary templates')}
          {link('/admin/activity', <RouteIcon size={18} />, 'Activities')}
          {link('/admin/attraction', <Camera size={18} />, 'Attractions')}
          {link('/admin/hotel', <BedDouble size={18} />, 'Hotels')}
          {link('/admin/transport', <Bus size={18} />, 'Transport')}
          {link('/admin/meal', <UtensilsCrossed size={18} />, 'Meals')}
        </>}
        <div className="side-user">
          <span className="avatar">{initials(profile.full_name || profile.email)}</span>
          <div className="who"><b>{profile.full_name || profile.email}</b><small>{isAdmin ? 'Administrator' : 'Team member'}</small></div>
          <button className="icon" onClick={signOut} title="Sign out"><LogOut size={18} /></button>
        </div>
      </aside>
      <div className="main">
        {!configured && <div className="banner">Local demo mode: data is stored only in this browser. Add Supabase keys to share it with a team (see README).</div>}
        <main className="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/trip/:id" element={<TripEditor />} />
            <Route path="/plan/:id" element={<PlanEditor />} />
            <Route path="/admin" element={<Navigate to="/admin/agency" />} />
            <Route path="/admin/:tab" element={isAdmin ? <Admin /> : <Navigate to="/" />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

export default function App() {
  return <HashRouter><AgencyProvider><AuthProvider><Shell /></AuthProvider></AgencyProvider></HashRouter>
}
