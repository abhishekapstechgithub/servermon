import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useWebSocket } from '../context/WebSocketContext'
import {
  LayoutDashboard, Server, FileCode2, Link2, Users, ScrollText,
  Settings, User, LogOut, Activity, Bell, Wifi, WifiOff
} from 'lucide-react'
import { useState, useEffect } from 'react'
import { getDashboard } from '../services/api'

const navItems = [
  { to: '/',            icon: LayoutDashboard, label: 'Dashboard', exact: true },
  { to: '/servers',     icon: Server,          label: 'Servers' },
  { to: '/templates',   icon: FileCode2,       label: 'Templates' },
  { to: '/assignments', icon: Link2,           label: 'Assignments' },
  { to: '/alerts',      icon: Bell,            label: 'Alerts' },
  { to: '/logs',        icon: ScrollText,      label: 'Logs' },
]
const adminNavItems = [
  { to: '/users',    icon: Users,    label: 'Users' },
  { to: '/settings', icon: Settings, label: 'Settings' },
]

export default function Layout() {
  const { user, logout, isAdmin } = useAuth()
  const { connected } = useWebSocket()
  const navigate = useNavigate()
  const [alerts, setAlerts] = useState(0)
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const fetchAlerts = async () => {
      try { const res = await getDashboard(); setAlerts(res.data.unacked_alerts || 0) } catch {}
    }
    fetchAlerts()
    const iv = setInterval(fetchAlerts, 30000)
    const ti = setInterval(() => setNow(new Date()), 1000)
    return () => { clearInterval(iv); clearInterval(ti) }
  }, [])

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 bg-night-900 border-r border-night-600 flex flex-col shrink-0">
        <div className="p-5 border-b border-night-600">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-cyan-500 rounded-lg flex items-center justify-center">
              <Activity size={16} className="text-night-950" />
            </div>
            <div>
              <div className="font-display font-bold text-white leading-none">ServerMon</div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5 flex items-center gap-1">
                v2.0.0
                {connected
                  ? <span className="text-emerald-400 flex items-center gap-0.5"><Wifi size={8} /> live</span>
                  : <span className="text-slate-600 flex items-center gap-0.5"><WifiOff size={8} /> poll</span>}
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          <div className="text-[10px] font-mono uppercase tracking-widest text-slate-600 px-3 py-2">Monitoring</div>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <item.icon size={15} />
              {item.label}
              {item.label === 'Alerts' && alerts > 0 && (
                <span className="ml-auto w-5 h-5 bg-rose-500 rounded-full text-[9px] font-bold text-white flex items-center justify-center">
                  {alerts > 9 ? '9+' : alerts}
                </span>
              )}
            </NavLink>
          ))}

          {isAdmin && (
            <>
              <div className="text-[10px] font-mono uppercase tracking-widest text-slate-600 px-3 py-2 mt-3">Admin</div>
              {adminNavItems.map((item) => (
                <NavLink key={item.to} to={item.to} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  <item.icon size={15} />
                  {item.label}
                </NavLink>
              ))}
            </>
          )}
        </nav>

        <div className="p-3 border-t border-night-600 space-y-1">
          <NavLink to="/profile" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <User size={15} /> Profile
          </NavLink>
          <button onClick={() => { logout(); navigate('/login') }} className="nav-link w-full text-left hover:text-rose-400">
            <LogOut size={15} /> Logout
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 bg-night-900 border-b border-night-600 flex items-center justify-between px-6 shrink-0">
          <div className="text-xs font-mono text-slate-500">
            {now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            <span className="ml-3 text-cyan-500">{now.toLocaleTimeString()}</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm">
              <div className="w-7 h-7 bg-cyan-500/20 border border-cyan-500/30 rounded-full flex items-center justify-center text-cyan-400 text-xs font-bold">
                {user?.username?.[0]?.toUpperCase()}
              </div>
              <div>
                <div className="text-xs font-medium text-slate-200 leading-none">{user?.username}</div>
                <div className="text-[10px] font-mono text-slate-500 capitalize">{user?.role}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
