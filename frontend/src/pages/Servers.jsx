import { useState, useEffect } from 'react'
import { getServers, createServer, updateServer, deleteServer } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Plus, Pencil, Trash2, Server } from 'lucide-react'
import Modal from '../components/Modal'

const empty = { name: '', host: '', port: 22, username: '', password: '', cpu_threshold: 85, ram_threshold: 85, disk_threshold: 90 }

export default function Servers() {
  const [servers, setServers] = useState([])
  const [modal, setModal] = useState(null) // null | 'create' | 'edit'
  const [form, setForm] = useState(empty)
  const [editId, setEditId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { isAdmin } = useAuth()

  const fetch = async () => {
    const res = await getServers()
    setServers(res.data)
  }
  useEffect(() => { fetch() }, [])

  const openCreate = () => { setForm(empty); setEditId(null); setError(''); setModal('edit') }
  const openEdit = (s) => {
    setForm({ name: s.name, host: s.host, port: s.port, username: s.username, password: '', cpu_threshold: s.cpu_threshold, ram_threshold: s.ram_threshold, disk_threshold: s.disk_threshold })
    setEditId(s.id); setError(''); setModal('edit')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      if (editId) await updateServer(editId, form)
      else await createServer(form)
      setModal(null)
      fetch()
    } catch (err) {
      setError(err.response?.data?.detail || 'Error saving server')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this server and all its data?')) return
    await deleteServer(id)
    fetch()
  }

  const f = (field, val) => setForm(p => ({ ...p, [field]: val }))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Servers</h1>
          <p className="text-xs text-slate-500 font-mono mt-1">{servers.length} servers configured</p>
        </div>
        {isAdmin && <button onClick={openCreate} className="btn-primary flex items-center gap-2"><Plus size={15} />Add Server</button>}
      </div>

      {servers.length === 0 ? (
        <div className="card text-center py-16 text-slate-500">
          <Server size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-mono text-sm">No servers configured yet</p>
          {isAdmin && <button onClick={openCreate} className="btn-primary mt-4 inline-flex items-center gap-2"><Plus size={14} />Add First Server</button>}
        </div>
      ) : (
        <div className="grid gap-4">
          {servers.map((s) => (
            <div key={s.id} className="card flex items-center gap-4 hover:border-night-500 transition-colors">
              <div className="w-10 h-10 bg-cyan-500/10 border border-cyan-500/20 rounded-xl flex items-center justify-center">
                <Server size={18} className="text-cyan-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-slate-100">{s.name}</div>
                <div className="text-xs font-mono text-slate-500">{s.username}@{s.host}:{s.port}</div>
              </div>
              <div className="hidden md:flex gap-6 text-xs font-mono text-slate-500">
                <div><span className="text-slate-600">CPU&gt;</span> {s.cpu_threshold}%</div>
                <div><span className="text-slate-600">RAM&gt;</span> {s.ram_threshold}%</div>
                <div><span className="text-slate-600">Disk&gt;</span> {s.disk_threshold}%</div>
              </div>
              {isAdmin && (
                <div className="flex gap-2">
                  <button onClick={() => openEdit(s)} className="btn-secondary px-2.5 py-1.5"><Pencil size={13} /></button>
                  <button onClick={() => handleDelete(s.id)} className="btn-danger px-2.5 py-1.5"><Trash2 size={13} /></button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {modal === 'edit' && (
        <Modal title={editId ? 'Edit Server' : 'Add Server'} onClose={() => setModal(null)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-xs font-mono text-slate-400 mb-1.5">Name</label>
                <input className="input" value={form.name} onChange={e => f('name', e.target.value)} placeholder="Production Web Server" required />
              </div>
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1.5">Host / IP</label>
                <input className="input" value={form.host} onChange={e => f('host', e.target.value)} placeholder="192.168.1.1" required />
              </div>
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1.5">SSH Port</label>
                <input className="input" type="number" value={form.port} onChange={e => f('port', +e.target.value)} required />
              </div>
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1.5">SSH Username</label>
                <input className="input" value={form.username} onChange={e => f('username', e.target.value)} placeholder="ubuntu" required />
              </div>
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1.5">SSH Password {editId && <span className="text-slate-600">(leave blank to keep)</span>}</label>
                <input className="input" type="password" value={form.password} onChange={e => f('password', e.target.value)} placeholder="••••••••" {...(!editId && { required: true })} />
              </div>
            </div>
            <div className="border-t border-night-600 pt-4">
              <div className="text-xs font-mono text-slate-500 mb-3 uppercase tracking-wider">Alert Thresholds (%)</div>
              <div className="grid grid-cols-3 gap-3">
                {['cpu_threshold', 'ram_threshold', 'disk_threshold'].map(k => (
                  <div key={k}>
                    <label className="block text-xs font-mono text-slate-400 mb-1.5 capitalize">{k.split('_')[0]}</label>
                    <input className="input" type="number" min="1" max="100" value={form[k]} onChange={e => f(k, +e.target.value)} />
                  </div>
                ))}
              </div>
            </div>
            {error && <div className="text-xs text-rose-400 bg-rose-400/10 border border-rose-400/20 rounded px-3 py-2 font-mono">{error}</div>}
            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Saving...' : 'Save Server'}</button>
              <button type="button" onClick={() => setModal(null)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
