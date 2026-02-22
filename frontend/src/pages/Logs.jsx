import { useState, useEffect } from 'react'
import { getHistory, exportCSV, deleteLogs, getServers } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Download, Trash2, Filter, RefreshCw } from 'lucide-react'
import StatusBadge from '../components/StatusBadge'

export default function Logs() {
  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [servers, setServers] = useState([])
  const [filters, setFilters] = useState({ server_id: '', status: '', date_from: '', date_to: '' })
  const [loading, setLoading] = useState(false)
  const [offset, setOffset] = useState(0)
  const limit = 50
  const { isAdmin } = useAuth()

  const fetchServers = async () => { const r = await getServers(); setServers(r.data) }
  useEffect(() => { fetchServers() }, [])

  const fetchLogs = async () => {
    setLoading(true)
    const params = { limit, offset, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) }
    const r = await getHistory(params)
    setLogs(r.data.logs); setTotal(r.data.total)
    setLoading(false)
  }
  useEffect(() => { fetchLogs() }, [offset, filters])

  const handleExport = async () => {
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v))
    const r = await exportCSV(params)
    const url = URL.createObjectURL(new Blob([r.data]))
    const a = document.createElement('a'); a.href = url; a.download = 'monitoring_export.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  const handleDeleteAll = async () => {
    if (!confirm('Delete ALL monitoring logs? This cannot be undone.')) return
    await deleteLogs(); fetchLogs()
  }

  const f = (k, v) => { setFilters(p => ({ ...p, [k]: v })); setOffset(0) }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Monitoring Logs</h1>
          <p className="text-xs text-slate-500 font-mono mt-1">{total} total records</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchLogs} className="btn-secondary flex items-center gap-2"><RefreshCw size={13} />Refresh</button>
          <button onClick={handleExport} className="btn-secondary flex items-center gap-2"><Download size={13} />Export CSV</button>
          {isAdmin && <button onClick={handleDeleteAll} className="btn-danger flex items-center gap-2"><Trash2 size={13} />Clear Logs</button>}
        </div>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="card-header flex items-center gap-2"><Filter size={12} />Filters</div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1">Server</label>
            <select className="input" value={filters.server_id} onChange={e => f('server_id', e.target.value)}>
              <option value="">All servers</option>
              {servers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1">Status</label>
            <select className="input" value={filters.status} onChange={e => f('status', e.target.value)}>
              <option value="">All statuses</option>
              <option value="OK">OK</option>
              <option value="WARNING">WARNING</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1">From</label>
            <input className="input" type="datetime-local" value={filters.date_from} onChange={e => f('date_from', e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1">To</label>
            <input className="input" type="datetime-local" value={filters.date_to} onChange={e => f('date_to', e.target.value)} />
          </div>
        </div>
      </div>

      {/* Logs table */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500 font-mono text-sm">
            <RefreshCw size={14} className="animate-spin mr-2" />Loading...
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-16 text-slate-500 font-mono text-sm">No logs found for current filters</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-night-600">
                  {['Server', 'Template', 'CPU', 'RAM', 'Disk', 'Status', 'Output', 'Checked At'].map(h => (
                    <th key={h} className="text-left py-3 px-4 text-xs font-mono text-slate-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className={`border-b border-night-700 text-xs transition-colors hover:bg-night-700/40 ${log.status === 'CRITICAL' ? 'bg-rose-500/5' : log.status === 'WARNING' ? 'bg-amber-500/5' : ''}`}>
                    <td className="py-2.5 px-4 font-medium text-slate-200">{log.server_name}</td>
                    <td className="py-2.5 px-4 text-slate-400 font-mono">{log.template_name}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-300">{log.cpu_usage != null ? `${log.cpu_usage.toFixed(1)}%` : '—'}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-300">{log.ram_usage != null ? `${log.ram_usage.toFixed(1)}%` : '—'}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-300">{log.disk_usage != null ? `${log.disk_usage.toFixed(1)}%` : '—'}</td>
                    <td className="py-2.5 px-4"><StatusBadge status={log.status} /></td>
                    <td className="py-2.5 px-4 text-slate-500 font-mono max-w-[200px] truncate" title={log.command_output}>{log.command_output || '—'}</td>
                    <td className="py-2.5 px-4 text-slate-500 font-mono whitespace-nowrap">{log.checked_at ? new Date(log.checked_at).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {total > limit && (
        <div className="flex items-center justify-between text-sm font-mono">
          <span className="text-slate-500">Showing {offset + 1}–{Math.min(offset + limit, total)} of {total}</span>
          <div className="flex gap-2">
            <button disabled={offset === 0} onClick={() => setOffset(p => Math.max(0, p - limit))} className="btn-secondary disabled:opacity-40">← Prev</button>
            <button disabled={offset + limit >= total} onClick={() => setOffset(p => p + limit)} className="btn-secondary disabled:opacity-40">Next →</button>
          </div>
        </div>
      )}
    </div>
  )
}
