import { useState } from 'react'
import { changePassword } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { User, Lock, CheckCircle2, XCircle } from 'lucide-react'

export default function Profile() {
  const { user } = useAuth()
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm: '' })
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.new_password !== form.confirm) {
      setMsg({ ok: false, text: 'New passwords do not match' }); return
    }
    setLoading(true); setMsg(null)
    try {
      await changePassword({ current_password: form.current_password, new_password: form.new_password })
      setMsg({ ok: true, text: 'Password changed successfully' })
      setForm({ current_password: '', new_password: '', confirm: '' })
    } catch (err) { setMsg({ ok: false, text: err.response?.data?.detail || 'Error' }) }
    finally { setLoading(false) }
  }

  return (
    <div className="space-y-6 max-w-lg">
      <div>
        <h1 className="font-display font-bold text-2xl text-white">Profile</h1>
        <p className="text-xs text-slate-500 font-mono mt-1">Your account information</p>
      </div>

      {/* Account info */}
      <div className="card">
        <div className="card-header flex items-center gap-2"><User size={12} />Account</div>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-16 h-16 bg-cyan-500/10 border border-cyan-500/20 rounded-2xl flex items-center justify-center text-2xl font-bold text-cyan-400 font-display">
              {user?.username?.[0]?.toUpperCase()}
            </div>
            <div>
              <div className="font-semibold text-xl text-white">{user?.username}</div>
              <div className="text-xs font-mono text-slate-500 capitalize mt-0.5">{user?.role}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Change password */}
      <div className="card">
        <div className="card-header flex items-center gap-2"><Lock size={12} />Change Password</div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {['current_password', 'new_password', 'confirm'].map((k, i) => (
            <div key={k}>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">
                {['Current Password', 'New Password', 'Confirm New Password'][i]}
              </label>
              <input
                className="input"
                type="password"
                value={form[k]}
                onChange={e => setForm(p => ({ ...p, [k]: e.target.value }))}
                placeholder="••••••••"
                required
              />
            </div>
          ))}
          {msg && (
            <div className={`flex items-center gap-2 text-xs rounded-lg px-3 py-2 font-mono border ${msg.ok ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' : 'text-rose-400 bg-rose-400/10 border-rose-400/20'}`}>
              {msg.ok ? <CheckCircle2 size={13} /> : <XCircle size={13} />} {msg.text}
            </div>
          )}
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  )
}
