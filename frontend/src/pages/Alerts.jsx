import { useState, useEffect } from 'react'
import { getAlerts, acknowledgeAlert, acknowledgeAll } from '../services/api'
import { Bell, CheckCheck, Filter, RefreshCw } from 'lucide-react'
import StatusBadge from '../components/StatusBadge'
import Modal from '../components/Modal'

export default function Alerts() {
  const [alerts, setAlerts] = useState([])
  const [total, setTotal] = useState(0)
  const [filters, setFilters] = useState({ acknowledged: '', alert_type: '' })
  const [ackModal, setAckModal] = useState(null) // alert id
  const [ackComment, setAckComment] = useState('')
  const [loading, setLoading] = useState(false)
  const [offset, setOffset] = useState(0)
  const limit = 50

  const fetch = async () => {
    setLoading(true)
    const params = { limit, offset }
    if (filters.acknowledged !== '') params.acknowledged = filters.acknowledged === 'true'
    if (filters.alert_type) params.alert_type = filters.alert_type
    const r = await getAlerts(params)
    setAlerts(r.data.alerts || [])
    setTotal(r.data.total || 0)
    setLoading(false)
  }
  useEffect(() => { fetch() }, [filters, offset])

  const handleAck = async () => {
    if (!ackModal) return
    await acknowledgeAlert(ackModal, { comment: ackComment })
    setAckModal(null); setAckComment(''); fetch()
  }

  const handleAckAll = async () => {
    if (!confirm('Acknowledge all unacknowledged alerts?')) return
    await acknowledgeAll({ comment: 'Bulk acknowledged' })
    fetch()
  }

  const f = (k, v) => { setFilters(p => ({ ...p, [k]: v })); setOffset(0) }

  const alertTypeColor = { TRIGGERED: 'text-rose-400', RECOVERED: 'text-emerald-400', ESCALATED: 'text-orange-400' }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Alert History</h1>
          <p className="text-xs text-slate-500 font-mono mt-1">{total} total alerts</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetch} className="btn-secondary flex items-center gap-2"><RefreshCw size={13} />Refresh</button>
          <button onClick={handleAckAll} className="btn-secondary flex items-center gap-2 text-emerald-400 border-emerald-400/20">
            <CheckCheck size={13} />Ack All
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="card-header flex items-center gap-2"><Filter size={12} />Filters</div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1">Status</label>
            <select className="input" value={filters.acknowledged} onChange={e => f('acknowledged', e.target.value)}>
              <option value="">All</option>
              <option value="false">Unacknowledged</option>
              <option value="true">Acknowledged</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1">Type</label>
            <select className="input" value={filters.alert_type} onChange={e => f('alert_type', e.target.value)}>
              <option value="">All types</option>
              <option value="TRIGGERED">Triggered</option>
              <option value="RECOVERED">Recovered</option>
              <option value="ESCALATED">Escalated</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-500 font-mono text-sm">
            <RefreshCw size={14} className="animate-spin mr-2" />Loading...
          </div>
        ) : alerts.length === 0 ? (
          <div className="text-center py-12 text-slate-500 font-mono text-sm">
            <Bell size={32} className="mx-auto mb-3 opacity-20" />
            No alerts found
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-night-600">
                {['Type', 'Server', 'Template', 'Status Change', 'Ack', 'By', 'Comment', 'Time', ''].map(h => (
                  <th key={h} className="text-left py-3 px-3 text-xs font-mono text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {alerts.map(alert => (
                <tr key={alert.id} className={`border-b border-night-700 text-xs hover:bg-night-700/40 transition-colors ${!alert.acknowledged && alert.alert_type === 'TRIGGERED' ? 'bg-rose-500/5' : ''}`}>
                  <td className="py-2.5 px-3">
                    <span className={`font-mono font-bold ${alertTypeColor[alert.alert_type] || 'text-slate-400'}`}>
                      {alert.alert_type}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-200">{alert.server_name}</td>
                  <td className="py-2.5 px-3 text-slate-400 font-mono">{alert.template_name}</td>
                  <td className="py-2.5 px-3 font-mono">
                    <span className="text-slate-500">{alert.previous_status || '—'}</span>
                    <span className="text-slate-600 mx-1">→</span>
                    <StatusBadge status={alert.current_status} />
                  </td>
                  <td className="py-2.5 px-3">
                    {alert.acknowledged
                      ? <span className="text-emerald-400 font-mono">✓</span>
                      : <span className="text-slate-600 font-mono">✗</span>}
                  </td>
                  <td className="py-2.5 px-3 text-slate-400 font-mono">{alert.acknowledged_by || '—'}</td>
                  <td className="py-2.5 px-3 text-slate-500 max-w-[160px] truncate">{alert.ack_comment || '—'}</td>
                  <td className="py-2.5 px-3 text-slate-500 font-mono whitespace-nowrap">
                    {alert.timestamp ? new Date(alert.timestamp).toLocaleString() : '—'}
                  </td>
                  <td className="py-2.5 px-3">
                    {!alert.acknowledged && (
                      <button
                        onClick={() => { setAckModal(alert.id); setAckComment('') }}
                        className="flex items-center gap-1 text-xs text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-lg hover:bg-emerald-400/20 border border-emerald-400/20 whitespace-nowrap"
                      >
                        <CheckCheck size={11} /> Ack
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {total > limit && (
        <div className="flex items-center justify-between text-sm font-mono">
          <span className="text-slate-500">Showing {offset + 1}–{Math.min(offset + limit, total)} of {total}</span>
          <div className="flex gap-2">
            <button disabled={offset === 0} onClick={() => setOffset(p => Math.max(0, p - limit))} className="btn-secondary disabled:opacity-40">← Prev</button>
            <button disabled={offset + limit >= total} onClick={() => setOffset(p => p + limit)} className="btn-secondary disabled:opacity-40">Next →</button>
          </div>
        </div>
      )}

      {ackModal && (
        <Modal title="Acknowledge Alert" onClose={() => setAckModal(null)}>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Comment (optional)</label>
              <textarea
                className="input h-24 resize-none"
                value={ackComment}
                onChange={e => setAckComment(e.target.value)}
                placeholder="Add a note about this alert..."
              />
            </div>
            <div className="flex gap-3">
              <button onClick={handleAck} className="btn-primary flex items-center gap-2 flex-1">
                <CheckCheck size={14} /> Acknowledge
              </button>
              <button onClick={() => setAckModal(null)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
