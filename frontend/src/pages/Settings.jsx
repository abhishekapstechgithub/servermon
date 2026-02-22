import { useState, useEffect } from 'react'
import { getEmailSettings, saveEmailSettings, testEmail, getAuditLogs } from '../services/api'
import { Mail, Send, CheckCircle2, XCircle } from 'lucide-react'

export default function Settings() {
  const [form, setForm] = useState({ smtp_host: '', smtp_port: 587, email_address: '', password: '', use_tls: true, alert_recipients: '' })
  const [loading, setLoading] = useState(false)
  const [testing, setTesting] = useState(false)
  const [msg, setMsg] = useState(null)
  const [auditLogs, setAuditLogs] = useState([])

  useEffect(() => {
    getEmailSettings().then(r => {
      const d = r.data
      setForm({ smtp_host: d.smtp_host, smtp_port: d.smtp_port, email_address: d.email_address, password: '', use_tls: d.use_tls, alert_recipients: d.alert_recipients })
    }).catch(() => {})
    getAuditLogs().then(r => setAuditLogs(r.data)).catch(() => {})
  }, [])

  const handleSave = async (e) => {
    e.preventDefault(); setLoading(true); setMsg(null)
    try {
      await saveEmailSettings(form)
      setMsg({ ok: true, text: 'Email settings saved successfully' })
    } catch (err) { setMsg({ ok: false, text: err.response?.data?.detail || 'Save failed' }) }
    finally { setLoading(false) }
  }

  const handleTest = async () => {
    setTesting(true); setMsg(null)
    try {
      const r = await testEmail()
      setMsg({ ok: r.data.success, text: r.data.message })
    } catch { setMsg({ ok: false, text: 'Test failed' }) }
    finally { setTesting(false) }
  }

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display font-bold text-2xl text-white">Settings</h1>
        <p className="text-xs text-slate-500 font-mono mt-1">System configuration</p>
      </div>

      {/* Email settings */}
      <div className="card">
        <div className="card-header flex items-center gap-2"><Mail size={12} />Email / SMTP Configuration</div>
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
              <input className="input" type="email" value={form.email_address} onChange={e => f('email_address', e.target.value)} placeholder="alerts@company.com" required />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Password <span className="text-slate-600">(leave blank to keep)</span></label>
              <input className="input" type="password" value={form.password} onChange={e => f('password', e.target.value)} placeholder="••••••••" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1.5">Alert Recipients <span className="text-slate-600">(comma-separated)</span></label>
            <input className="input" value={form.alert_recipients} onChange={e => f('alert_recipients', e.target.value)} placeholder="ops@company.com, admin@company.com" />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.use_tls} onChange={e => f('use_tls', e.target.checked)} className="accent-cyan-500" />
            <span className="text-sm text-slate-300">Use STARTTLS (recommended)</span>
          </label>

          {msg && (
            <div className={`flex items-center gap-2 text-xs rounded-lg px-3 py-2 font-mono border ${msg.ok ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' : 'text-rose-400 bg-rose-400/10 border-rose-400/20'}`}>
              {msg.ok ? <CheckCircle2 size={13} /> : <XCircle size={13} />} {msg.text}
            </div>
          )}

          <div className="flex gap-3">
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Saving...' : 'Save Settings'}</button>
            <button type="button" onClick={handleTest} disabled={testing} className="btn-secondary flex items-center gap-2">
              <Send size={13} />{testing ? 'Sending...' : 'Send Test Email'}
            </button>
          </div>
        </form>
      </div>

      {/* Audit logs */}
      <div className="card">
        <div className="card-header">Recent Audit Logs</div>
        {auditLogs.length === 0 ? (
          <p className="text-slate-500 text-sm font-mono">No audit events yet.</p>
        ) : (
          <div className="space-y-2">
            {auditLogs.slice(0, 20).map((log) => (
              <div key={log.id} className="flex items-center gap-3 text-xs font-mono py-2 border-b border-night-700 last:border-0">
                <span className="text-slate-500 shrink-0">{new Date(log.timestamp).toLocaleString()}</span>
                <span className="text-cyan-400">{log.performed_by}</span>
                <span className="text-slate-400">{log.action}</span>
                {log.details && <span className="text-slate-600 truncate">{log.details}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
