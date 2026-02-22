import { useState, useEffect } from 'react'
import { getEmailSettings, saveEmailSettings, testEmail, getAuditLogs, getTags, createTag, deleteTag } from '../services/api'
import { Mail, Send, CheckCircle2, XCircle, Plus, Tag, Trash2 } from 'lucide-react'

export default function Settings() {
  const [form, setForm] = useState({ smtp_host: '', smtp_port: 587, email_address: '', password: '', use_tls: true, alert_recipients: '', escalation_email: '', escalation_delay_minutes: 30 })
  const [loading, setLoading] = useState(false)
  const [testing, setTesting] = useState(false)
  const [msg, setMsg] = useState(null)
  const [auditLogs, setAuditLogs] = useState([])
  const [tags, setTags] = useState([])
  const [newTag, setNewTag] = useState({ name: '', color: '#22d3ee' })

  useEffect(() => {
    getEmailSettings().then(r => {
      const d = r.data
      setForm({ smtp_host: d.smtp_host, smtp_port: d.smtp_port, email_address: d.email_address, password: '', use_tls: d.use_tls, alert_recipients: d.alert_recipients, escalation_email: d.escalation_email || '', escalation_delay_minutes: d.escalation_delay_minutes })
    }).catch(() => {})
    getAuditLogs().then(r => setAuditLogs(r.data.logs || [])).catch(() => {})
    getTags().then(r => setTags(r.data)).catch(() => {})
  }, [])

  const handleSave = async (e) => {
    e.preventDefault(); setLoading(true); setMsg(null)
    try { await saveEmailSettings(form); setMsg({ ok: true, text: 'Saved successfully' }) }
    catch (err) { setMsg({ ok: false, text: err.response?.data?.detail || 'Save failed' }) }
    finally { setLoading(false) }
  }

  const handleTest = async () => {
    setTesting(true); setMsg(null)
    try { const r = await testEmail(); setMsg({ ok: r.data.success, text: r.data.message }) }
    catch { setMsg({ ok: false, text: 'Test failed' }) }
    finally { setTesting(false) }
  }

  const handleCreateTag = async () => {
    if (!newTag.name.trim()) return
    await createTag(newTag)
    setNewTag({ name: '', color: '#22d3ee' })
    getTags().then(r => setTags(r.data))
  }

  const handleDeleteTag = async (id) => {
    await deleteTag(id)
    setTags(prev => prev.filter(t => t.id !== id))
  }

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))
  const MsgBox = ({ m }) => m ? (
    <div className={`flex items-center gap-2 text-xs rounded-lg px-3 py-2 font-mono border ${m.ok ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' : 'text-rose-400 bg-rose-400/10 border-rose-400/20'}`}>
      {m.ok ? <CheckCircle2 size={13} /> : <XCircle size={13} />} {m.text}
    </div>
  ) : null

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display font-bold text-2xl text-white">Settings</h1>
        <p className="text-xs text-slate-500 font-mono mt-1">System configuration</p>
      </div>

      {/* Email settings */}
      <div className="card">
        <div className="card-header flex items-center gap-2"><Mail size={12} />SMTP / Email</div>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">SMTP Host</label>
              <input className="input" value={form.smtp_host} onChange={e => f('smtp_host', e.target.value)} placeholder="smtp.gmail.com" required />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Port</label>
              <input className="input" type="number" value={form.smtp_port} onChange={e => f('smtp_port', +e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Email Address</label>
              <input className="input" type="email" value={form.email_address} onChange={e => f('email_address', e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Password <span className="text-slate-600">(blank to keep)</span></label>
              <input className="input" type="password" value={form.password} onChange={e => f('password', e.target.value)} placeholder="••••••••" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1.5">Alert Recipients <span className="text-slate-600">(comma-separated)</span></label>
            <input className="input" value={form.alert_recipients} onChange={e => f('alert_recipients', e.target.value)} placeholder="ops@company.com" />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.use_tls} onChange={e => f('use_tls', e.target.checked)} className="accent-cyan-500" />
            <span className="text-sm text-slate-300">Use STARTTLS</span>
          </label>

          {/* Feature 7 — Escalation */}
          <div className="border-t border-night-600 pt-4">
            <div className="text-xs font-mono text-slate-500 mb-3 uppercase tracking-wider">Alert Escalation</div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1.5">Escalation Email</label>
                <input className="input" type="email" value={form.escalation_email} onChange={e => f('escalation_email', e.target.value)} placeholder="manager@company.com" />
              </div>
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1.5">Escalate After (minutes)</label>
                <input className="input" type="number" min="5" value={form.escalation_delay_minutes} onChange={e => f('escalation_delay_minutes', +e.target.value)} />
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-2">If a CRITICAL alert is unacknowledged for this many minutes, an escalation email is sent.</p>
          </div>

          <MsgBox m={msg} />
          <div className="flex gap-3">
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Saving...' : 'Save Settings'}</button>
            <button type="button" onClick={handleTest} disabled={testing} className="btn-secondary flex items-center gap-2">
              <Send size={13} />{testing ? 'Sending...' : 'Test Email'}
            </button>
          </div>
        </form>
      </div>

      {/* Feature 5 — Tag management */}
      <div className="card">
        <div className="card-header flex items-center gap-2"><Tag size={12} />Server Tags</div>
        <div className="flex gap-2 mb-4">
          <input className="input flex-1" value={newTag.name} onChange={e => setNewTag(p => ({ ...p, name: e.target.value }))} placeholder="Tag name (e.g. Production)" onKeyDown={e => e.key === 'Enter' && handleCreateTag()} />
          <input type="color" value={newTag.color} onChange={e => setNewTag(p => ({ ...p, color: e.target.value }))} className="w-10 h-9 rounded border border-night-500 bg-night-700 cursor-pointer" />
          <button onClick={handleCreateTag} className="btn-primary px-3"><Plus size={14} /></button>
        </div>
        <div className="flex flex-wrap gap-2">
          {tags.map(tag => (
            <div key={tag.id} className="flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-full border" style={{ color: tag.color, borderColor: tag.color + '50', backgroundColor: tag.color + '15' }}>
              {tag.name}
              <button onClick={() => handleDeleteTag(tag.id)} className="hover:text-rose-400 transition-colors"><Trash2 size={11} /></button>
            </div>
          ))}
          {tags.length === 0 && <p className="text-slate-500 text-xs font-mono">No tags yet. Create one above.</p>}
        </div>
      </div>

      {/* Audit logs */}
      <div className="card">
        <div className="card-header">Audit Logs</div>
        {auditLogs.length === 0 ? (
          <p className="text-slate-500 text-sm font-mono">No audit events yet.</p>
        ) : (
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="flex items-center gap-3 text-xs font-mono py-1.5 border-b border-night-700 last:border-0">
                <span className="text-slate-500 shrink-0">{log.timestamp ? new Date(log.timestamp).toLocaleString() : ''}</span>
                <span className="text-cyan-400">{log.performed_by}</span>
                <span className="text-slate-400">{log.action}</span>
                {log.details && <span className="text-slate-600 truncate">{log.details}</span>}
                {log.ip_address && <span className="text-slate-700 ml-auto shrink-0">{log.ip_address}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
