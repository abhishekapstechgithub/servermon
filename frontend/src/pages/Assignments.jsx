import { useState, useEffect } from 'react'
import { getAssignments, createAssignment, updateAssignment, deleteAssignment, getServers, getTemplates } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Plus, Trash2, Link2, Bell, BellOff } from 'lucide-react'
import Modal from '../components/Modal'

const empty = { server_id: '', template_id: '', interval_minutes: 5, alert_enabled: true, recovery_alert: true, cpu_override: '', ram_override: '', disk_override: '' }

export default function Assignments() {
  const [assignments, setAssignments] = useState([])
  const [servers, setServers] = useState([])
  const [templates, setTemplates] = useState([])
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState(empty)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { isAdmin } = useAuth()

  const fetchAll = async () => {
    const [a, s, t] = await Promise.all([getAssignments(), getServers(), getTemplates()])
    setAssignments(a.data); setServers(s.data); setTemplates(t.data)
  }
  useEffect(() => { fetchAll() }, [])

  const handleSubmit = async (e) => {
    e.preventDefault(); setLoading(true); setError('')
    try {
      const payload = {
        ...form,
        server_id: +form.server_id,
        template_id: +form.template_id,
        cpu_override: form.cpu_override !== '' ? +form.cpu_override : null,
        ram_override: form.ram_override !== '' ? +form.ram_override : null,
        disk_override: form.disk_override !== '' ? +form.disk_override : null,
      }
      await createAssignment(payload)
      setModal(false); setForm(empty); fetchAll()
    } catch (err) { setError(err.response?.data?.detail || 'Error') }
    finally { setLoading(false) }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this assignment?')) return
    await deleteAssignment(id); fetchAll()
  }

  const toggleAlert = async (a) => {
    await updateAssignment(a.id, { alert_enabled: !a.alert_enabled }); fetchAll()
  }

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Assignments</h1>
          <p className="text-xs text-slate-500 font-mono mt-1">{assignments.length} assignments</p>
        </div>
        {isAdmin && <button onClick={() => { setError(''); setModal(true) }} className="btn-primary flex items-center gap-2"><Plus size={15} />New Assignment</button>}
      </div>

      {assignments.length === 0 ? (
        <div className="card text-center py-16 text-slate-500">
          <Link2 size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-mono text-sm">No assignments yet.</p>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-night-600">
                {['Server', 'Template', 'Interval', 'Overrides', 'Alerts', 'Recovery', ''].map(h => (
                  <th key={h} className="text-left py-3 px-4 text-xs font-mono text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {assignments.map((a) => (
                <tr key={a.id} className="border-b border-night-700 hover:bg-night-700/40 transition-colors">
                  <td className="py-3 px-4 font-medium text-slate-200">{a.server_name}</td>
                  <td className="py-3 px-4 text-slate-400 font-mono text-xs">{a.template_name}</td>
                  <td className="py-3 px-4 text-slate-400 font-mono text-xs">{a.interval_minutes}m</td>
                  <td className="py-3 px-4 text-xs font-mono text-slate-500">
                    {[a.cpu_override && `CPU:${a.cpu_override}%`, a.ram_override && `RAM:${a.ram_override}%`, a.disk_override && `Disk:${a.disk_override}%`].filter(Boolean).join(' ') || '—'}
                  </td>
                  <td className="py-3 px-4">
                    {isAdmin ? (
                      <button onClick={() => toggleAlert(a)} className={`flex items-center gap-1.5 text-xs font-mono px-2 py-1 rounded-lg transition-all ${a.alert_enabled ? 'text-emerald-400 bg-emerald-400/10' : 'text-slate-500 bg-night-700'}`}>
                        {a.alert_enabled ? <Bell size={12} /> : <BellOff size={12} />}
                        {a.alert_enabled ? 'ON' : 'OFF'}
                      </button>
                    ) : <span className={`font-mono text-xs ${a.alert_enabled ? 'text-emerald-400' : 'text-slate-500'}`}>{a.alert_enabled ? 'ON' : 'OFF'}</span>}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`font-mono text-xs ${a.recovery_alert ? 'text-cyan-400' : 'text-slate-500'}`}>{a.recovery_alert ? 'ON' : 'OFF'}</span>
                  </td>
                  <td className="py-3 px-4">
                    {isAdmin && <button onClick={() => handleDelete(a.id)} className="btn-danger px-2 py-1"><Trash2 size={12} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <Modal title="New Assignment" onClose={() => setModal(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Server</label>
              <select className="input" value={form.server_id} onChange={e => f('server_id', e.target.value)} required>
                <option value="">Select a server...</option>
                {servers.map(s => <option key={s.id} value={s.id}>{s.name} ({s.host})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Template</label>
              <select className="input" value={form.template_id} onChange={e => f('template_id', e.target.value)} required>
                <option value="">Select a template...</option>
                {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Check Interval (minutes)</label>
              <input className="input" type="number" min="1" value={form.interval_minutes} onChange={e => f('interval_minutes', +e.target.value)} />
            </div>

            {/* Feature 4 — Threshold overrides */}
            <div className="border-t border-night-600 pt-3">
              <div className="text-xs font-mono text-slate-500 mb-2 uppercase tracking-wider">Threshold Overrides <span className="text-slate-600 normal-case">(blank = use server default)</span></div>
              <div className="grid grid-cols-3 gap-3">
                {[['cpu_override', 'CPU %'], ['ram_override', 'RAM %'], ['disk_override', 'Disk %']].map(([k, l]) => (
                  <div key={k}>
                    <label className="block text-xs font-mono text-slate-400 mb-1.5">{l}</label>
                    <input className="input" type="number" min="1" max="100" value={form[k]} onChange={e => f(k, e.target.value)} placeholder="—" />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.alert_enabled} onChange={e => f('alert_enabled', e.target.checked)} className="accent-cyan-500" />
                <span className="text-sm text-slate-300">Enable Alerts</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.recovery_alert} onChange={e => f('recovery_alert', e.target.checked)} className="accent-cyan-500" />
                <span className="text-sm text-slate-300">Recovery Alert</span>
              </label>
            </div>
            {error && <div className="text-xs text-rose-400 bg-rose-400/10 border border-rose-400/20 rounded px-3 py-2 font-mono">{error}</div>}
            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Creating...' : 'Create Assignment'}</button>
              <button type="button" onClick={() => setModal(false)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
