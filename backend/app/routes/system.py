"""
Feature 8 — System self-monitoring health endpoint.
Feature 9 — Dashboard analytics.
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, text, Integer
from datetime import datetime, timedelta
from app.database import get_db, engine
from app.models.monitoring import MonitoringLog, AlertHistory
from app.models.template import Assignment
from app.models.server import Server
from app.auth.auth import get_current_user
from app.scheduler.scheduler import get_scheduler_status

router = APIRouter(prefix="/api/system", tags=["system"])


def _is_error(status: str) -> bool:
    return status in ("CRITICAL", "WARNING")


@router.get("/health")
def system_health(db: Session = Depends(get_db), _=Depends(get_current_user)):
    # DB check
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False

    sched = get_scheduler_status()

    total_servers     = db.query(Server).count()
    total_assignments = db.query(Assignment).count()
    total_logs        = db.query(MonitoringLog).count()

    try:
        unacked_alerts = db.query(AlertHistory).filter(AlertHistory.acknowledged == False).count()
    except Exception:
        unacked_alerts = 0

    last_log = db.query(MonitoringLog).order_by(MonitoringLog.checked_at.desc()).first()

    since_24h = datetime.utcnow() - timedelta(hours=24)
    logs_24h = db.query(MonitoringLog).filter(MonitoringLog.checked_at >= since_24h).count()
    errors_24h = db.query(MonitoringLog).filter(
        MonitoringLog.checked_at >= since_24h,
        MonitoringLog.status.in_(["WARNING", "CRITICAL"])
    ).count()

    return {
        "status": "healthy" if db_ok and sched["running"] else "degraded",
        "database": "connected" if db_ok else "error",
        "scheduler": sched,
        "stats": {
            "total_servers":     total_servers,
            "total_assignments": total_assignments,
            "total_logs":        total_logs,
            "unacked_alerts":    unacked_alerts,
            "logs_24h":          logs_24h,
            "errors_24h":        errors_24h,
        },
        "last_check": last_log.checked_at.isoformat() if last_log and last_log.checked_at else None,
        "timestamp":  datetime.utcnow().isoformat(),
    }


@router.get("/analytics")
def analytics(db: Session = Depends(get_db), _=Depends(get_current_user)):
    """Feature 9 — top problematic servers, hourly alerts, 24h resource averages."""
    since_24h = datetime.utcnow() - timedelta(hours=24)

    # ── Top 5 problematic servers ──────────────────────────────────────────────
    # Fetch per-server stats using Python aggregation (avoids SQLAlchemy 2 case() issues)
    server_logs = (
        db.query(MonitoringLog.server_id, MonitoringLog.status)
        .filter(MonitoringLog.checked_at >= since_24h)
        .all()
    )

    server_stats: dict = {}
    for row in server_logs:
        s = server_stats.setdefault(row.server_id, {"total": 0, "errors": 0})
        s["total"] += 1
        if row.status in ("CRITICAL", "WARNING"):
            s["errors"] += 1

    top_servers_data = []
    for sid, stats in sorted(server_stats.items(), key=lambda x: x[1]["errors"], reverse=True)[:5]:
        server = db.query(Server).filter(Server.id == sid).first()
        t = stats["total"]
        e = stats["errors"]
        top_servers_data.append({
            "server_id":    sid,
            "server_name":  server.name if server else "Unknown",
            "total_checks": t,
            "errors":       e,
            "uptime_pct":   round((1 - e / t) * 100, 1) if t > 0 else 100.0,
        })

    # ── Average CPU/RAM/Disk last 24h ──────────────────────────────────────────
    avgs = db.query(
        func.avg(MonitoringLog.cpu_usage),
        func.avg(MonitoringLog.ram_usage),
        func.avg(MonitoringLog.disk_usage),
    ).filter(MonitoringLog.checked_at >= since_24h).first()

    # ── Hourly breakdown (Python aggregation) ─────────────────────────────────
    hourly_logs = (
        db.query(MonitoringLog.checked_at, MonitoringLog.status)
        .filter(MonitoringLog.checked_at >= since_24h)
        .all()
    )

    hourly: dict = {}
    for row in hourly_logs:
        if row.checked_at:
            h = row.checked_at.hour
            bucket = hourly.setdefault(h, {"hour": h, "total": 0, "critical": 0, "warning": 0})
            bucket["total"] += 1
            if row.status == "CRITICAL":
                bucket["critical"] += 1
            elif row.status == "WARNING":
                bucket["warning"] += 1

    return {
        "top_problematic_servers": top_servers_data,
        "averages_24h": {
            "cpu":  round(avgs[0], 1) if avgs[0] else None,
            "ram":  round(avgs[1], 1) if avgs[1] else None,
            "disk": round(avgs[2], 1) if avgs[2] else None,
        },
        "hourly_24h": sorted(hourly.values(), key=lambda x: x["hour"]),
    }
