import { useState, useEffect } from 'react'
import { getTemplates, createTemplate, updateTemplate, deleteTemplate } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Plus, Pencil, Trash2, FileCode2 } from 'lucide-react'
import Modal from '../components/Modal'

const empty = { name: '', command: '', expected_output: '', condition: 'contains' }
const CONDITIONS = ['contains', 'equals', 'not_contains', 'regex']

export default function Templates() {
  const [templates, setTemplates] = useState([])
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState(empty)
  const [editId, setEditId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { isAdmin } = useAuth()

  const fetch = async () => { const r = await getTemplates(); setTemplates(r.data) }
  useEffect(() => { fetch() }, [])

  const openCreate = () => { setForm(empty); setEditId(null); setError(''); setModal(true) }
  const openEdit = (t) => { setForm({ name: t.name, command: t.command, expected_output: t.expected_output || '', condition: t.condition }); setEditId(t.id); setError(''); setModal(true) }

  const handleSubmit = async (e) => {
    e.preventDefault(); setLoading(true); setError('')
    try {
      if (editId) await updateTemplate(editId, form)
      else await createTemplate(form)
      setModal(false); fetch()
    } catch (err) { setError(err.response?.data?.detail || 'Error') }
    finally { setLoading(false) }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this template?')) return
    await deleteTemplate(id); fetch()
  }

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Templates</h1>
          <p className="text-xs text-slate-500 font-mono mt-1">{templates.length} monitoring templates</p>
        </div>
        {isAdmin && <button onClick={openCreate} className="btn-primary flex items-center gap-2"><Plus size={15} />New Template</button>}
      </div>

      {templates.length === 0 ? (
        <div className="card text-center py-16 text-slate-500">
          <FileCode2 size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-mono text-sm">No templates yet. Create one to start monitoring services.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {templates.map((t) => (
            <div key={t.id} className="card hover:border-night-500 transition-colors">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 bg-violet-500/10 border border-violet-500/20 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                    <FileCode2 size={14} className="text-violet-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-100">{t.name}</div>
                    <div className="text-xs font-mono text-cyan-400 mt-1 bg-night-700 px-2 py-1 rounded inline-block">{t.command}</div>
                    {t.expected_output && (
                      <div className="text-xs text-slate-500 mt-1">
                        <span className="text-slate-600">condition:</span>{' '}
                        <span className="text-amber-400 font-mono">{t.condition}</span>{' '}
                        <span className="text-slate-400">"{t.expected_output}"</span>
                      </div>
                    )}
                  </div>
                </div>
                {isAdmin && (
                  <div className="flex gap-2 shrink-0">
                    <button onClick={() => openEdit(t)} className="btn-secondary px-2.5 py-1.5"><Pencil size={13} /></button>
                    <button onClick={() => handleDelete(t.id)} className="btn-danger px-2.5 py-1.5"><Trash2 size={13} /></button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <Modal title={editId ? 'Edit Template' : 'New Template'} onClose={() => setModal(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Template Name</label>
              <input className="input" value={form.name} onChange={e => f('name', e.target.value)} placeholder="Nginx Status Check" required />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">SSH Command</label>
              <input className="input font-mono" value={form.command} onChange={e => f('command', e.target.value)} placeholder="systemctl is-active nginx" required />
              <p className="text-xs text-slate-600 mt-1">Command to execute on the remote server via SSH</p>
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Expected Output <span className="text-slate-600">(optional)</span></label>
              <input className="input font-mono" value={form.expected_output} onChange={e => f('expected_output', e.target.value)} placeholder="active" />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Match Condition</label>
              <select className="input" value={form.condition} onChange={e => f('condition', e.target.value)}>
                {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            {error && <div className="text-xs text-rose-400 bg-rose-400/10 border border-rose-400/20 rounded px-3 py-2 font-mono">{error}</div>}
            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Saving...' : 'Save Template'}</button>
              <button type="button" onClick={() => setModal(false)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
