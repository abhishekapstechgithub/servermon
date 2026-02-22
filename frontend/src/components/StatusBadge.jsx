export default function StatusBadge({ status }) {
  const config = {
    OK:          { cls: 'badge-ok',          dot: 'bg-emerald-400', pulse: false },
    WARNING:     { cls: 'badge-warning',     dot: 'bg-amber-400',   pulse: false },
    CRITICAL:    { cls: 'badge-critical',    dot: 'bg-rose-400',    pulse: true  },
    MAINTENANCE: { cls: 'badge-maintenance', dot: 'bg-blue-400',    pulse: false },
  }[status] || { cls: 'badge-ok', dot: 'bg-slate-400', pulse: false }

  return (
    <span className={`${config.cls} inline-flex items-center gap-1.5`}>
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot} ${config.pulse ? 'animate-pulse' : ''}`} />
      {status}
    </span>
  )
}
