import { useState, useEffect, useCallback, useRef } from 'react'
import { getDashboard, getLatestLogs, getChartData, getSystemHealth, getAnalytics, acknowledgeAlert, getAlerts } from '../services/api'
import { useWebSocket } from '../context/WebSocketContext'
import {
  Server, CheckCircle2, AlertTriangle, XCircle, Zap, RefreshCw,
  Wifi, WifiOff, Wrench, TrendingUp, TrendingDown, Minus, Bell, CheckCheck, Activity
} from 'lucide-react'
import StatusBadge from '../components/StatusBadge'
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts'

const STATUS_COLORS = { OK: '#34d399', WARNING: '#fbbf24', CRITICAL: '#fb7185', MAINTENANCE: '#60a5fa' }

function StatCard({ icon: Icon, label, value, color, pulse, trend }) {
  const colors = {
    emerald: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
    amber:   'text-amber-400   bg-amber-400/10   border-amber-400/20',
    rose:    'text-rose-400    bg-rose-400/10    border-rose-400/20',
    cyan:    'text-cyan-400    bg-cyan-400/10    border-cyan-400/20',
    violet:  'text-violet-400  bg-violet-400/10  border-violet-400/20',
    blue:    'text-blue-400    bg-blue-400/10    border-blue-400/20',
    orange:  'text-orange-400  bg-orange-400/10  border-orange-400/20',
  }
  const c = colors[color] || colors.cyan
  return (
    <div className="card flex items-center gap-4 animate-slide-up">
      <div className={`p-3 rounded-xl border ${c} ${pulse ? 'animate-pulse-slow' : ''} shrink-0`}>
        <Icon size={20} />
      </div>
      <div className="min-w-0">
        <div className="text-2xl font-display font-bold text-white">{value}</div>
        <div className="text-xs text-slate-500 font-mono truncate">{label}</div>
      </div>
      {trend !== undefined && (
        <div className="ml-auto shrink-0">
          {trend > 0 ? <TrendingUp size={14} className="text-rose-400" />
          : trend < 0 ? <TrendingDown size={14} className="text-emerald-400" />
          : <Minus size={14} className="text-slate-600" />}
        </div>
      )}
    </div>
  )
}

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-night-800 border border-night-500 rounded-lg px-3 py-2 text-xs font-mono shadow-xl">
      <div className="text-slate-400 mb-1">{label}</div>
      {payload.map(p => (
        <div key={p.dataKey} style={{ color: p.color }}>{p.dataKey}: {p.value?.toFixed(1)}{p.unit || '%'}</div>
      ))}
    </div>
  )
}

export default function Dashboard() {
  const [summary, setSummary]         = useState(null)
  const [latest, setLatest]           = useState([])
  const [chartData, setChartData]     = useState([])
  const [health, setHealth]           = useState(null)
  const [analytics, setAnalytics]     = useState(null)
  const [unackedAlerts, setUnacked]   = useState([])
  const [loading, setLoading]         = useState(true)
  const [lastRefresh, setLastRefresh] = useState(new Date())
  const prevLatest = useRef({})

  const { connected, lastUpdate, subscribe } = useWebSocket()

  const fetchAll = useCallback(async () => {
    try {
      const [s, l, c, h, a, al] = await Promise.all([
        getDashboard(), getLatestLogs(), getChartData({ limit: 40 }),
        getSystemHealth(), getAnalytics(),
        getAlerts({ acknowledged: false, limit: 10 }),
      ])
      setSummary(s.data)
      setLatest(l.data)
      setChartData(c.data)
      setHealth(h.data)
      setAnalytics(a.data)
      setUnacked(al.data.alerts || [])
      setLastRefresh(new Date())
      // Build previous state map for trend detection
      l.data.forEach(log => { prevLatest.current[log.server_id + '_' + log.template_id] = log.status })
    } catch {}
    setLoading(false)
  }, [])

  // Initial load + periodic fallback
  useEffect(() => {
    fetchAll()
    const iv = setInterval(fetchAll, 60000)  // fallback refresh every 60s
    return () => clearInterval(iv)
  }, [fetchAll])

  // Feature 1 — WebSocket live updates
  useEffect(() => {
    const unsub = subscribe((msg) => {
      if (msg.type === 'logs_update') {
        setLatest(prev => {
          const updated = [...prev]
          msg.data.forEach(newLog => {
            const idx = updated.findIndex(l => l.server_id === newLog.server_id && l.template_name === newLog.template_name)
            if (idx >= 0) updated[idx] = newLog
          })
          return updated
        })
        setChartData(prev => {
          const entry = msg.data[0]
          if (!entry) return prev
          const updated = [...prev, { time: new Date().toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' }), cpu: entry.cpu_usage, ram: entry.ram_usage, disk: entry.disk_usage }]
          return updated.slice(-40)
        })
        setLastRefresh(new Date())
        // Re-fetch summary + alerts on any update
        getDashboard().then(r => setSummary(r.data)).catch(() => {})
        getAlerts({ acknowledged: false, limit: 10 }).then(r => setUnacked(r.data.alerts || [])).catch(() => {})
      }
    })
    return unsub
  }, [subscribe])

  const handleAck = async (id) => {
    await acknowledgeAlert(id, { comment: 'Acknowledged from dashboard' })
    setUnacked(prev => prev.filter(a => a.id !== id))
    setSummary(prev => prev ? { ...prev, unacked_alerts: Math.max(0, (prev.unacked_alerts || 1) - 1) } : prev)
  }

  const pieData = summary ? [
    { name: 'OK',          value: summary.ok_count },
    { name: 'Warning',     value: summary.warning_count },
    { name: 'Critical',    value: summary.critical_count },
    { name: 'Maintenance', value: summary.maintenance_count },
  ].filter(d => d.value > 0) : []

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-slate-500 font-mono text-sm">
      <RefreshCw size={16} className="animate-spin mr-2" /> Loading...
    </div>
  )

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Dashboard</h1>
          <div className="flex items-center gap-3 mt-1">
            <p className="text-xs font-mono text-slate-500">
              Updated: {lastRefresh.toLocaleTimeString()}
              {lastUpdate && <span className="ml-2 text-cyan-500">via WS</span>}
            </p>
            <div className={`flex items-center gap-1 text-xs font-mono ${connected ? 'text-emerald-400' : 'text-slate-600'}`}>
              {connected ? <Wifi size={11} /> : <WifiOff size={11} />}
              {connected ? 'Live' : 'Polling'}
            </div>
          </div>
        </div>
        <button onClick={fetchAll} className="btn-secondary flex items-center gap-2">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* System health bar */}
      {health && (
        <div className={`rounded-xl px-4 py-2.5 flex items-center gap-4 text-xs font-mono border ${
          health.status === 'healthy'
            ? 'bg-emerald-400/5 border-emerald-400/20 text-emerald-400'
            : 'bg-amber-400/5 border-amber-400/20 text-amber-400'
        }`}>
          <Activity size={13} />
          <span className="uppercase tracking-widest">{health.status}</span>
          <span className="text-slate-500">·</span>
          <span>DB: {health.database}</span>
          <span className="text-slate-500">·</span>
          <span>Scheduler: {health.scheduler.running ? '✓ running' : '✗ stopped'}</span>
          <span className="text-slate-500">·</span>
          <span>Last check: {health.last_check ? new Date(health.last_check).toLocaleTimeString() : 'never'}</span>
          <span className="text-slate-500">·</span>
          <span>24h errors: {health.stats.errors_24h}</span>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
        <StatCard icon={CheckCircle2} label="OK"           value={summary?.ok_count ?? 0}          color="emerald" />
        <StatCard icon={AlertTriangle} label="Warning"     value={summary?.warning_count ?? 0}      color="amber" />
        <StatCard icon={XCircle}       label="Critical"    value={summary?.critical_count ?? 0}     color="rose"   pulse={summary?.critical_count > 0} />
        <StatCard icon={Wrench}        label="Maintenance" value={summary?.maintenance_count ?? 0}  color="blue" />
        <StatCard icon={Server}        label="Servers"     value={summary?.total_servers ?? 0}      color="cyan" />
        <StatCard icon={Zap}           label="Active Alerts" value={summary?.active_alerts ?? 0}   color="violet" />
        <StatCard icon={Bell}          label="Unacknowledged" value={summary?.unacked_alerts ?? 0}  color="orange" pulse={summary?.unacked_alerts > 0} />
      </div>

      {/* Analytics row */}
      {analytics && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Averages */}
          <div className="card">
            <div className="card-header">24h Averages</div>
            <div className="space-y-3">
              {[
                { label: 'CPU', value: analytics.averages_24h.cpu, color: '#22d3ee' },
                { label: 'RAM', value: analytics.averages_24h.ram, color: '#818cf8' },
                { label: 'Disk', value: analytics.averages_24h.disk, color: '#fb7185' },
              ].map(({ label, value, color }) => (
                <div key={label}>
                  <div className="flex justify-between text-xs font-mono mb-1">
                    <span className="text-slate-400">{label}</span>
                    <span style={{ color }}>{value != null ? `${value}%` : '—'}</span>
                  </div>
                  <div className="h-1.5 bg-night-700 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${value || 0}%`, backgroundColor: color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top problematic servers */}
          <div className="card">
            <div className="card-header">Top Problematic Servers (24h)</div>
            {analytics.top_problematic_servers.length === 0 ? (
              <div className="text-center text-slate-600 text-xs font-mono py-4">All servers healthy ✓</div>
            ) : (
              <div className="space-y-2">
                {analytics.top_problematic_servers.map((s, i) => (
                  <div key={s.server_id} className="flex items-center gap-2 text-xs">
                    <span className="text-slate-600 font-mono w-4">#{i + 1}</span>
                    <span className="flex-1 text-slate-300 truncate">{s.server_name}</span>
                    <span className={`font-mono font-bold ${s.uptime_pct >= 99 ? 'text-emerald-400' : s.uptime_pct >= 95 ? 'text-amber-400' : 'text-rose-400'}`}>
                      {s.uptime_pct}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Hourly error chart */}
          <div className="card">
            <div className="card-header">Alerts by Hour (24h)</div>
            <ResponsiveContainer width="100%" height={120}>
              <BarChart data={analytics.hourly_24h}>
                <XAxis dataKey="hour" stroke="#475569" tick={{ fontSize: 9, fontFamily: 'JetBrains Mono' }} tickFormatter={h => `${h}h`} />
                <YAxis stroke="#475569" tick={{ fontSize: 9 }} width={20} />
                <Tooltip contentStyle={{ background: '#0f141e', border: '1px solid #1e2a3d', borderRadius: 6, fontSize: 11 }} />
                <Bar dataKey="critical" fill="#fb7185" radius={[2, 2, 0, 0]} stackId="a" />
                <Bar dataKey="warning"  fill="#fbbf24" radius={[2, 2, 0, 0]} stackId="a" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card">
          <div className="card-header">CPU Usage</div>
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3d" />
              <XAxis dataKey="time" stroke="#475569" tick={{ fontSize: 9, fontFamily: 'JetBrains Mono' }} />
              <YAxis stroke="#475569" tick={{ fontSize: 9 }} domain={[0, 100]} unit="%" />
              <Tooltip content={<ChartTooltip />} />
              <Line type="monotone" dataKey="cpu" stroke="#22d3ee" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-header">RAM Usage</div>
          <ResponsiveContainer width="100%" height={160}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="ramG" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#818cf8" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#818cf8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3d" />
              <XAxis dataKey="time" stroke="#475569" tick={{ fontSize: 9, fontFamily: 'JetBrains Mono' }} />
              <YAxis stroke="#475569" tick={{ fontSize: 9 }} domain={[0, 100]} unit="%" />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="ram" stroke="#818cf8" fill="url(#ramG)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-header">Service Status</div>
          {pieData.length === 0 ? (
            <div className="flex items-center justify-center h-[160px] text-slate-600 text-xs font-mono">No data</div>
          ) : (
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={42} outerRadius={65} dataKey="value" paddingAngle={3}>
                  {pieData.map(entry => (
                    <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#6b7280'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#0f141e', border: '1px solid #1e2a3d', borderRadius: 8, fontSize: 11 }} />
                <Legend wrapperStyle={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Unacknowledged alerts widget */}
      {unackedAlerts.length > 0 && (
        <div className="card border-amber-400/20">
          <div className="card-header flex items-center gap-2 text-amber-400">
            <Bell size={12} /> Unacknowledged Alerts ({unackedAlerts.length})
          </div>
          <div className="space-y-2">
            {unackedAlerts.slice(0, 5).map(alert => (
              <div key={alert.id} className="flex items-center gap-3 text-xs py-2 border-b border-night-700 last:border-0">
                <span className={`font-mono font-bold ${alert.current_status === 'CRITICAL' ? 'text-rose-400' : 'text-amber-400'}`}>
                  {alert.alert_type}
                </span>
                <span className="text-slate-300">{alert.server_name}</span>
                <span className="text-slate-500">→</span>
                <span className="text-slate-400 font-mono">{alert.template_name}</span>
                <span className="text-slate-600 ml-auto">
                  {alert.timestamp ? new Date(alert.timestamp).toLocaleTimeString() : ''}
                </span>
                <button
                  onClick={() => handleAck(alert.id)}
                  className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 bg-emerald-400/10 px-2 py-1 rounded-lg transition-colors border border-emerald-400/20"
                >
                  <CheckCheck size={11} /> Ack
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live service table */}
      <div className="card">
        <div className="card-header">Live Service Status</div>
        {latest.length === 0 ? (
          <div className="text-center text-slate-500 text-sm py-8 font-mono">
            No monitoring data. Create assignments to start monitoring.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-night-600">
                  {['Server', 'Template', 'CPU', 'RAM', 'Disk', 'Status', 'Last Checked'].map(h => (
                    <th key={h} className="text-left py-2 px-3 text-xs font-mono text-slate-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {latest.map((log) => (
                  <tr key={`${log.server_id}-${log.template_id}`}
                    className={`border-b border-night-700 hover:bg-night-700/50 transition-colors ${
                      log.status === 'CRITICAL' ? 'bg-rose-500/5' :
                      log.status === 'WARNING'  ? 'bg-amber-500/5' :
                      log.status === 'MAINTENANCE' ? 'bg-blue-500/5' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3 font-medium text-slate-200">{log.server_name}</td>
                    <td className="py-2.5 px-3 text-slate-400 font-mono text-xs">{log.template_name}</td>
                    <td className="py-2.5 px-3 font-mono text-xs">
                      <span className={log.cpu_usage > 85 ? 'text-rose-400' : 'text-slate-300'}>
                        {log.cpu_usage != null ? `${log.cpu_usage.toFixed(1)}%` : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs">
                      <span className={log.ram_usage > 85 ? 'text-amber-400' : 'text-slate-300'}>
                        {log.ram_usage != null ? `${log.ram_usage.toFixed(1)}%` : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs">
                      <span className={log.disk_usage > 90 ? 'text-rose-400' : 'text-slate-300'}>
                        {log.disk_usage != null ? `${log.disk_usage.toFixed(1)}%` : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3"><StatusBadge status={log.status} /></td>
                    <td className="py-2.5 px-3 text-slate-500 font-mono text-xs">
                      {log.checked_at ? new Date(log.checked_at).toLocaleTimeString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
