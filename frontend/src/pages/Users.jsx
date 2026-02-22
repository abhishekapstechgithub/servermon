import { useState, useEffect } from 'react'
import { getUsers, createUser, updateUser, deleteUser } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Plus, Trash2, Users as UsersIcon, ShieldCheck, UserCheck } from 'lucide-react'
import Modal from '../components/Modal'

const empty = { username: '', password: '', role: 'user' }

export default function Users() {
  const [users, setUsers] = useState([])
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState(empty)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const { user: me } = useAuth()

  const fetch = async () => { const r = await getUsers(); setUsers(r.data) }
  useEffect(() => { fetch() }, [])

  const handleSubmit = async (e) => {
    e.preventDefault(); setLoading(true); setError('')
    try {
      await createUser(form); setModal(false); setForm(empty); fetch()
    } catch (err) { setError(err.response?.data?.detail || 'Error') }
    finally { setLoading(false) }
  }

  const handleToggleActive = async (u) => {
    if (u.username === me.username) return
    await updateUser(u.id, { is_active: !u.is_active }); fetch()
  }

  const handleDelete = async (u) => {
    if (u.username === me.username) return
    if (!confirm(`Delete user ${u.username}?`)) return
    await deleteUser(u.id); fetch()
  }

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Users</h1>
          <p className="text-xs text-slate-500 font-mono mt-1">{users.length} users</p>
        </div>
        <button onClick={() => { setForm(empty); setError(''); setModal(true) }} className="btn-primary flex items-center gap-2"><Plus size={15} />Add User</button>
      </div>

      <div className="grid gap-3">
        {users.map((u) => (
          <div key={u.id} className={`card flex items-center gap-4 transition-colors ${!u.is_active ? 'opacity-60' : ''}`}>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${u.role === 'admin' ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400' : 'bg-slate-700 border-night-500 text-slate-400'}`}>
              {u.role === 'admin' ? <ShieldCheck size={18} /> : <UserCheck size={18} />}
            </div>
            <div className="flex-1">
              <div className="font-semibold text-slate-100 flex items-center gap-2">
                {u.username}
                {u.username === me.username && <span className="text-xs font-mono text-cyan-400 bg-cyan-400/10 px-2 py-0.5 rounded-full">you</span>}
              </div>
              <div className="text-xs text-slate-500 font-mono capitalize">{u.role} · Created {new Date(u.created_at).toLocaleDateString()}</div>
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-xs font-mono px-2 py-1 rounded-lg ${u.is_active ? 'text-emerald-400 bg-emerald-400/10' : 'text-slate-500 bg-night-700'}`}>
                {u.is_active ? 'Active' : 'Disabled'}
              </span>
              {u.username !== me.username && (
                <>
                  <button onClick={() => handleToggleActive(u)} className="btn-secondary text-xs px-3 py-1.5">
                    {u.is_active ? 'Disable' : 'Enable'}
                  </button>
                  <button onClick={() => handleDelete(u)} className="btn-danger px-2.5 py-1.5"><Trash2 size={13} /></button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {modal && (
        <Modal title="Create User" onClose={() => setModal(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Username</label>
              <input className="input" value={form.username} onChange={e => f('username', e.target.value)} placeholder="john_doe" required />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Password</label>
              <input className="input" type="password" value={form.password} onChange={e => f('password', e.target.value)} placeholder="••••••••" required />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Role</label>
              <select className="input" value={form.role} onChange={e => f('role', e.target.value)}>
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            {error && <div className="text-xs text-rose-400 bg-rose-400/10 border border-rose-400/20 rounded px-3 py-2 font-mono">{error}</div>}
            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Creating...' : 'Create User'}</button>
              <button type="button" onClick={() => setModal(false)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
