import axios from 'axios'

// Determine API base URL:
// - In Docker/production: relative "/api" — nginx proxies to backend container
// - In local dev: vite proxy handles "/api" → localhost:8000
// Never hardcode a hostname — this makes the app work at ANY deploy URL.
const BASE_URL = '/api'

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  // Ensure axios does NOT follow redirects automatically
  // (FastAPI redirect_slashes=False prevents them anyway, but belt-and-suspenders)
  maxRedirects: 0,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    // 307/308 redirects should not happen with redirect_slashes=False,
    // but handle them gracefully just in case
    if (err.response?.status === 307 || err.response?.status === 308) {
      console.warn('[API] Unexpected redirect — check nginx proxy config', err.config?.url)
    }
    if (err.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api

// Auth
export const login = (username, password) => {
  const params = new URLSearchParams()
  params.append('username', username)
  params.append('password', password)
  return api.post('/auth/login', params, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
}
export const getMe = () => api.get('/auth/me')
export const changePassword = (data) => api.post('/auth/change-password', data)

// Servers
export const getServers = () => api.get('/servers')
export const createServer = (data) => api.post('/servers', data)
export const updateServer = (id, data) => api.put(`/servers/${id}`, data)
export const deleteServer = (id) => api.delete(`/servers/${id}`)

// Templates
export const getTemplates = () => api.get('/templates')
export const createTemplate = (data) => api.post('/templates', data)
export const updateTemplate = (id, data) => api.put(`/templates/${id}`, data)
export const deleteTemplate = (id) => api.delete(`/templates/${id}`)

// Assignments
export const getAssignments = () => api.get('/assignments')
export const createAssignment = (data) => api.post('/assignments', data)
export const updateAssignment = (id, data) => api.put(`/assignments/${id}`, data)
export const deleteAssignment = (id) => api.delete(`/assignments/${id}`)

// Monitoring
export const getDashboard = () => api.get('/monitoring/dashboard')
export const getLatestLogs = () => api.get('/monitoring/latest')
export const getHistory = (params) => api.get('/monitoring/history', { params })
export const getChartData = (params) => api.get('/monitoring/chart-data', { params })
export const exportCSV = (params) => api.get('/monitoring/export/csv', { params, responseType: 'blob' })
export const deleteLogs = () => api.delete('/monitoring/logs')

// Users
export const getUsers = () => api.get('/users')
export const createUser = (data) => api.post('/users', data)
export const updateUser = (id, data) => api.put(`/users/${id}`, data)
export const deleteUser = (id) => api.delete(`/users/${id}`)

// Settings
export const getEmailSettings = () => api.get('/settings/email')
export const saveEmailSettings = (data) => api.post('/settings/email', data)
export const testEmail = () => api.post('/settings/email/test')
export const getAuditLogs = () => api.get('/settings/audit-logs')

// Alerts (Feature 2 & 3)
export const getAlerts = (params) => api.get('/alerts', { params })
export const acknowledgeAlert = (id, data) => api.put(`/alerts/${id}/acknowledge`, data)
export const acknowledgeAll = (data) => api.put('/alerts/acknowledge-all', data)

// Tags (Feature 5)
export const getTags = () => api.get('/tags')
export const createTag = (data) => api.post('/tags', data)
export const deleteTag = (id) => api.delete(`/tags/${id}`)
export const assignTags = (serverId, data) => api.put(`/tags/server/${serverId}`, data)
export const getServerTags = (serverId) => api.get(`/tags/server/${serverId}`)

// System (Feature 8 & 9)
export const getSystemHealth = () => api.get('/system/health')
export const getAnalytics = () => api.get('/system/analytics')

// Maintenance (Feature 6)
export const toggleMaintenance = (serverId) => api.put(`/servers/${serverId}/maintenance`)

// Export JSON (Feature 12)
export const exportJSON = (params) => api.get('/monitoring/export/json', { params, responseType: 'blob' })
