import { useState, useEffect } from 'react'
import { getServers, createServer, updateServer, deleteServer, toggleMaintenance, getTags, assignTags } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Plus, Pencil, Trash2, Server, Wrench, Tag } from 'lucide-react'
import Modal from '../components/Modal'

const empty = { name: '', host: '', port: 22, username: '', password: '', cpu_threshold: 85, ram_threshold: 85, disk_threshold: 90 }

export default function Servers() {
  const [servers, setServers] = useState([])
  const [tags, setTags] = useState([])
  const [modal, setModal] = useState(null)
  const [tagModal, setTagModal] = useState(null) // server id
  const [selectedTags, setSelectedTags] = useState([])
  const [form, setForm] = useState(empty)
  const [editId, setEditId] = useState(null)
  const [filterTag, setFilterTag] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { isAdmin } = useAuth()

  const fetch = async () => {
    const params = filterTag ? { tag_id: filterTag } : {}
    const [sr, tr] = await Promise.all([getServers(params), getTags()])
    setServers(sr.data); setTags(tr.data)
  }
  useEffect(() => { fetch() }, [filterTag])

  const openCreate = () => { setForm(empty); setEditId(null); setError(''); setModal('edit') }
  const openEdit = (s) => {
    setForm({ name: s.name, host: s.host, port: s.port, username: s.username, password: '', cpu_threshold: s.cpu_threshold, ram_threshold: s.ram_threshold, disk_threshold: s.disk_threshold })
    setEditId(s.id); setError(''); setModal('edit')
  }
  const openTagModal = (s) => {
    setSelectedTags(s.tags?.map(t => t.id) || [])
    setTagModal(s.id)
  }

  const handleSubmit = async (e) => {
    e.preventDefault(); setLoading(true); setError('')
    try {
      if (editId) await updateServer(editId, form)
      else await createServer(form)
      setModal(null); fetch()
    } catch (err) { setError(err.response?.data?.detail || 'Error') }
    finally { setLoading(false) }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this server and all its data?')) return
    await deleteServer(id); fetch()
  }

  const handleMaintenance = async (id) => {
    await toggleMaintenance(id); fetch()
  }

  const handleSaveTags = async () => {
    await assignTags(tagModal, { tag_ids: selectedTags })
    setTagModal(null); fetch()
  }

  const toggleTag = (id) => setSelectedTags(prev =>
    prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
  )

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Servers</h1>
          <p className="text-xs text-slate-500 font-mono mt-1">{servers.length} servers</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {/* Tag filter */}
          <select className="input w-40 text-xs" value={filterTag} onChange={e => setFilterTag(e.target.value)}>
            <option value="">All Tags</option>
            {tags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          {isAdmin && <button onClick={openCreate} className="btn-primary flex items-center gap-2"><Plus size={15} />Add Server</button>}
        </div>
      </div>

      {servers.length === 0 ? (
        <div className="card text-center py-16 text-slate-500">
          <Server size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-mono text-sm">No servers configured yet</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {servers.map((s) => (
            <div key={s.id} className={`card flex items-center gap-4 hover:border-night-500 transition-colors ${s.maintenance_mode ? 'border-blue-400/30 bg-blue-500/5' : ''}`}>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${s.maintenance_mode ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' : 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400'}`}>
                {s.maintenance_mode ? <Wrench size={16} /> : <Server size={16} />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-slate-100">{s.name}</span>
                  {s.maintenance_mode && (
                    <span className="text-xs font-mono text-blue-400 bg-blue-400/10 border border-blue-400/20 px-2 py-0.5 rounded-full">MAINTENANCE</span>
                  )}
                  {s.tags?.map(tag => (
                    <span key={tag.id} className="text-xs font-mono px-2 py-0.5 rounded-full border" style={{ color: tag.color, borderColor: tag.color + '40', backgroundColor: tag.color + '15' }}>
                      {tag.name}
                    </span>
                  ))}
                </div>
                <div className="text-xs font-mono text-slate-500">{s.username}@{s.host}:{s.port}</div>
              </div>
              <div className="hidden md:flex gap-5 text-xs font-mono text-slate-500 shrink-0">
                <div>CPU <span className="text-slate-400">{s.cpu_threshold}%</span></div>
                <div>RAM <span className="text-slate-400">{s.ram_threshold}%</span></div>
                <div>Disk <span className="text-slate-400">{s.disk_threshold}%</span></div>
              </div>
              {isAdmin && (
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => openTagModal(s)} className="btn-secondary px-2.5 py-1.5" title="Manage Tags"><Tag size={13} /></button>
                  <button
                    onClick={() => handleMaintenance(s.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs border transition-all ${s.maintenance_mode ? 'text-blue-400 bg-blue-400/10 border-blue-400/20' : 'btn-secondary'}`}
                    title="Toggle Maintenance"
                  ><Wrench size={13} /></button>
                  <button onClick={() => openEdit(s)} className="btn-secondary px-2.5 py-1.5"><Pencil size={13} /></button>
                  <button onClick={() => handleDelete(s.id)} className="btn-danger px-2.5 py-1.5"><Trash2 size={13} /></button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Edit/Create modal */}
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
                <label className="block text-xs font-mono text-slate-400 mb-1.5">
                  Password {editId && <span className="text-slate-600">(leave blank to keep)</span>}
                </label>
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

      {/* Tag assignment modal */}
      {tagModal && (
        <Modal title="Assign Tags" onClose={() => setTagModal(null)}>
          <div className="space-y-4">
            <p className="text-xs text-slate-500 font-mono">Select tags for this server. Create tags in Settings.</p>
            {tags.length === 0 ? (
              <p className="text-slate-500 text-sm">No tags created yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {tags.map(tag => (
                  <button
                    key={tag.id}
                    onClick={() => toggleTag(tag.id)}
                    className={`text-xs font-mono px-3 py-1.5 rounded-full border transition-all ${selectedTags.includes(tag.id) ? 'opacity-100 ring-2 ring-offset-1 ring-offset-night-800' : 'opacity-50'}`}
                    style={{ color: tag.color, borderColor: tag.color + '60', backgroundColor: tag.color + '20', ringColor: tag.color }}
                  >
                    {tag.name}
                  </button>
                ))}
              </div>
            )}
            <div className="flex gap-3 pt-2">
              <button onClick={handleSaveTags} className="btn-primary flex-1">Save Tags</button>
              <button onClick={() => setTagModal(null)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
