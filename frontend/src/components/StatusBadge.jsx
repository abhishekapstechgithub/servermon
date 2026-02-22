export default function StatusBadge({ status }) {
  const cls = {
    OK: 'badge-ok',
    WARNING: 'badge-warning',
    CRITICAL: 'badge-critical',
  }[status] || 'badge-ok'

  const dot = {
    OK: 'bg-emerald-400',
    WARNING: 'bg-amber-400',
    CRITICAL: 'bg-rose-400',
  }[status] || 'bg-emerald-400'

  return (
    <span className={`${cls} inline-flex items-center gap-1.5`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot} ${status === 'CRITICAL' ? 'animate-pulse' : ''}`} />
      {status}
    </span>
  )
}
