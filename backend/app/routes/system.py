"""
Feature 8 — System self-monitoring health endpoint.
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from app.database import get_db, engine
from app.models.monitoring import MonitoringLog, AlertHistory
from app.models.template import Assignment
from app.models.server import Server
from app.auth.auth import get_current_user
from app.scheduler.scheduler import get_scheduler_status

router = APIRouter(prefix="/api/system", tags=["system"])


@router.get("/health")
def system_health(db: Session = Depends(get_db), _=Depends(get_current_user)):
    # DB check
    try:
        db.execute(__import__("sqlalchemy").text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False

    # Scheduler
    sched = get_scheduler_status()

    # Stats
    total_servers = db.query(Server).count()
    total_assignments = db.query(Assignment).count()
    total_logs = db.query(MonitoringLog).count()
    unacked_alerts = db.query(AlertHistory).filter(AlertHistory.acknowledged == False).count()

    # Last check time
    last_log = db.query(MonitoringLog).order_by(MonitoringLog.checked_at.desc()).first()

    # 24h stats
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
            "total_servers": total_servers,
            "total_assignments": total_assignments,
            "total_logs": total_logs,
            "unacked_alerts": unacked_alerts,
            "logs_24h": logs_24h,
            "errors_24h": errors_24h,
        },
        "last_check": last_log.checked_at.isoformat() if last_log and last_log.checked_at else None,
        "timestamp": datetime.utcnow().isoformat(),
    }


@router.get("/analytics")
def analytics(db: Session = Depends(get_db), _=Depends(get_current_user)):
    """Feature 9 — Dashboard analytics: trends, top problematic servers, uptime."""
    since_24h = datetime.utcnow() - timedelta(hours=24)
    since_7d = datetime.utcnow() - timedelta(days=7)

    # Top 5 problematic servers (most CRITICAL/WARNING in 24h)
    from sqlalchemy import func, case
    top_servers = (
        db.query(
            MonitoringLog.server_id,
            func.count(MonitoringLog.id).label("total"),
            func.sum(case((MonitoringLog.status.in_(["CRITICAL", "WARNING"]), 1), else_=0)).label("errors"),
        )
        .filter(MonitoringLog.checked_at >= since_24h)
        .group_by(MonitoringLog.server_id)
        .order_by(func.sum(case((MonitoringLog.status.in_(["CRITICAL", "WARNING"]), 1), else_=0)).desc())
        .limit(5)
        .all()
    )

    top_servers_data = []
    for row in top_servers:
        server = db.query(Server).filter(Server.id == row.server_id).first()
        uptime_pct = round((1 - row.errors / row.total) * 100, 1) if row.total > 0 else 100
        top_servers_data.append({
            "server_id": row.server_id,
            "server_name": server.name if server else "Unknown",
            "total_checks": row.total,
            "errors": row.errors,
            "uptime_pct": uptime_pct,
        })

    # Average CPU/RAM last 24h
    avgs = db.query(
        func.avg(MonitoringLog.cpu_usage).label("avg_cpu"),
        func.avg(MonitoringLog.ram_usage).label("avg_ram"),
        func.avg(MonitoringLog.disk_usage).label("avg_disk"),
    ).filter(MonitoringLog.checked_at >= since_24h).first()

    # Alert frequency per hour (last 24h)
    from sqlalchemy import extract
    hourly = (
        db.query(
            extract("hour", MonitoringLog.checked_at).label("hour"),
            func.count(MonitoringLog.id).label("count"),
            func.sum(case((MonitoringLog.status == "CRITICAL", 1), else_=0)).label("critical"),
            func.sum(case((MonitoringLog.status == "WARNING", 1), else_=0)).label("warning"),
        )
        .filter(MonitoringLog.checked_at >= since_24h)
        .group_by(extract("hour", MonitoringLog.checked_at))
        .order_by(extract("hour", MonitoringLog.checked_at))
        .all()
    )

    return {
        "top_problematic_servers": top_servers_data,
        "averages_24h": {
            "cpu": round(avgs.avg_cpu, 1) if avgs.avg_cpu else None,
            "ram": round(avgs.avg_ram, 1) if avgs.avg_ram else None,
            "disk": round(avgs.avg_disk, 1) if avgs.avg_disk else None,
        },
        "hourly_24h": [
            {
                "hour": int(r.hour),
                "total": r.count,
                "critical": r.critical,
                "warning": r.warning,
            }
            for r in hourly
        ],
    }
