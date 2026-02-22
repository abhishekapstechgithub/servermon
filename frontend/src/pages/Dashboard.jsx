import { useState, useEffect, useCallback } from 'react'
import { getDashboard, getLatestLogs, getChartData } from '../services/api'
import { Server, CheckCircle2, AlertTriangle, XCircle, Zap, RefreshCw } from 'lucide-react'
import StatusBadge from '../components/StatusBadge'
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts'

const COLORS = { OK: '#34d399', WARNING: '#fbbf24', CRITICAL: '#fb7185' }
const CHART_COLORS = ['#22d3ee', '#818cf8', '#fb7185']

function StatCard({ icon: Icon, label, value, color, pulse }) {
  const colors = {
    emerald: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
    amber: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
    rose: 'text-rose-400 bg-rose-400/10 border-rose-400/20',
    cyan: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/20',
    violet: 'text-violet-400 bg-violet-400/10 border-violet-400/20',
  }
  const c = colors[color] || colors.cyan
  return (
    <div className="card flex items-center gap-4 animate-slide-up">
      <div className={`p-3 rounded-xl border ${c} ${pulse ? 'animate-pulse-slow' : ''}`}>
        <Icon size={20} />
      </div>
      <div>
        <div className="text-2xl font-display font-bold text-white">{value}</div>
        <div className="text-xs text-slate-500 font-mono">{label}</div>
      </div>
    </div>
  )
}

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div className="bg-night-800 border border-night-500 rounded-lg px-3 py-2 text-xs font-mono shadow-xl">
        <div className="text-slate-400 mb-1">{label}</div>
        {payload.map((p) => (
          <div key={p.dataKey} style={{ color: p.color }}>{p.dataKey}: {p.value?.toFixed(1)}%</div>
        ))}
      </div>
    )
  }
  return null
}

export default function Dashboard() {
  const [summary, setSummary] = useState(null)
  const [latest, setLatest] = useState([])
  const [chartData, setChartData] = useState([])
  const [loading, setLoading] = useState(true)
  const [lastRefresh, setLastRefresh] = useState(new Date())

  const fetchAll = useCallback(async () => {
    try {
      const [s, l, c] = await Promise.all([getDashboard(), getLatestLogs(), getChartData({ limit: 30 })])
      setSummary(s.data)
      setLatest(l.data)
      setChartData(c.data)
      setLastRefresh(new Date())
    } catch {}
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchAll()
    const iv = setInterval(fetchAll, 30000)
    return () => clearInterval(iv)
  }, [fetchAll])

  const pieData = summary ? [
    { name: 'OK', value: summary.ok_count },
    { name: 'Warning', value: summary.warning_count },
    { name: 'Critical', value: summary.critical_count },
  ].filter(d => d.value > 0) : []

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-slate-500 font-mono text-sm">
      <RefreshCw size={16} className="animate-spin mr-2" /> Loading...
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Dashboard</h1>
          <p className="text-xs font-mono text-slate-500 mt-1">
            Last updated: {lastRefresh.toLocaleTimeString()} — auto-refreshes every 30s
          </p>
        </div>
        <button onClick={fetchAll} className="btn-secondary flex items-center gap-2">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard icon={CheckCircle2} label="OK Services" value={summary?.ok_count ?? 0} color="emerald" />
        <StatCard icon={AlertTriangle} label="Warning" value={summary?.warning_count ?? 0} color="amber" />
        <StatCard icon={XCircle} label="Critical" value={summary?.critical_count ?? 0} color="rose" pulse={summary?.critical_count > 0} />
        <StatCard icon={Server} label="Total Servers" value={summary?.total_servers ?? 0} color="cyan" />
        <StatCard icon={Zap} label="Active Alerts" value={summary?.active_alerts ?? 0} color="violet" />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* CPU Line */}
        <div className="card lg:col-span-1">
          <div className="card-header">CPU Usage</div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3d" />
              <XAxis dataKey="time" stroke="#475569" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} />
              <YAxis stroke="#475569" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} domain={[0, 100]} unit="%" />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="cpu" stroke="#22d3ee" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* RAM Area */}
        <div className="card lg:col-span-1">
          <div className="card-header">RAM Usage</div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="ramGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#818cf8" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#818cf8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3d" />
              <XAxis dataKey="time" stroke="#475569" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} />
              <YAxis stroke="#475569" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} domain={[0, 100]} unit="%" />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="ram" stroke="#818cf8" fill="url(#ramGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Pie */}
        <div className="card">
          <div className="card-header">Status Distribution</div>
          {pieData.length === 0 ? (
            <div className="flex items-center justify-center h-[180px] text-slate-600 text-sm font-mono">No data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={75} dataKey="value" paddingAngle={3}>
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={COLORS[entry.name] || '#6b7280'} />
                  ))}
                </Pie>
                <Tooltip formatter={(v, n) => [v, n]} contentStyle={{ background: '#0f141e', border: '1px solid #1e2a3d', borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Disk Bar */}
      {chartData.length > 0 && (
        <div className="card">
          <div className="card-header">Disk Usage Over Time</div>
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2a3d" />
              <XAxis dataKey="time" stroke="#475569" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} />
              <YAxis stroke="#475569" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} domain={[0, 100]} unit="%" />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="disk" fill="#fb7185" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Latest monitoring table */}
      <div className="card">
        <div className="card-header">Live Service Status</div>
        {latest.length === 0 ? (
          <div className="text-center text-slate-500 text-sm py-8 font-mono">
            No monitoring data yet. Create assignments to start monitoring.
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
                  <tr key={log.id}
                    className={`border-b border-night-700 hover:bg-night-700/50 transition-colors ${
                      log.status === 'CRITICAL' ? 'bg-rose-500/5' : log.status === 'WARNING' ? 'bg-amber-500/5' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3 font-medium text-slate-200">{log.server_name}</td>
                    <td className="py-2.5 px-3 text-slate-400 font-mono text-xs">{log.template_name}</td>
                    <td className="py-2.5 px-3">
                      <span className={`font-mono text-xs ${log.cpu_usage > 85 ? 'text-rose-400' : 'text-slate-300'}`}>
                        {log.cpu_usage != null ? `${log.cpu_usage.toFixed(1)}%` : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`font-mono text-xs ${log.ram_usage > 85 ? 'text-amber-400' : 'text-slate-300'}`}>
                        {log.ram_usage != null ? `${log.ram_usage.toFixed(1)}%` : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`font-mono text-xs ${log.disk_usage > 90 ? 'text-rose-400' : 'text-slate-300'}`}>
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
