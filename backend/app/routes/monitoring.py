import csv
import io
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from datetime import datetime
from app.database import get_db
from app.models.monitoring import MonitoringLog
from app.models.server import Server
from app.models.template import Template
from app.schemas.monitoring import MonitoringLogResponse, DashboardSummary
from app.auth.auth import get_current_user, require_admin

router = APIRouter(prefix="/api/monitoring", tags=["monitoring"])


@router.get("/dashboard", response_model=DashboardSummary)
def get_dashboard(db: Session = Depends(get_db), _=Depends(get_current_user)):
    total_servers = db.query(Server).count()

    # Get latest status per assignment
    from sqlalchemy import func
    subq = (
        db.query(MonitoringLog.assignment_id, func.max(MonitoringLog.checked_at).label("max_time"))
        .group_by(MonitoringLog.assignment_id)
        .subquery()
    )
    latest_logs = (
        db.query(MonitoringLog)
        .join(subq, (MonitoringLog.assignment_id == subq.c.assignment_id) & (MonitoringLog.checked_at == subq.c.max_time))
        .all()
    )

    ok = sum(1 for l in latest_logs if l.status == "OK")
    warning = sum(1 for l in latest_logs if l.status == "WARNING")
    critical = sum(1 for l in latest_logs if l.status == "CRITICAL")

    return DashboardSummary(
        total_servers=total_servers,
        ok_count=ok,
        warning_count=warning,
        critical_count=critical,
        active_alerts=warning + critical,
    )


@router.get("/latest")
def get_latest_per_assignment(db: Session = Depends(get_db), _=Depends(get_current_user)):
    from sqlalchemy import func
    subq = (
        db.query(MonitoringLog.assignment_id, func.max(MonitoringLog.checked_at).label("max_time"))
        .group_by(MonitoringLog.assignment_id)
        .subquery()
    )
    logs = (
        db.query(MonitoringLog)
        .join(subq, (MonitoringLog.assignment_id == subq.c.assignment_id) & (MonitoringLog.checked_at == subq.c.max_time))
        .all()
    )
    result = []
    for log in logs:
        server = db.query(Server).filter(Server.id == log.server_id).first()
        template = db.query(Template).filter(Template.id == log.template_id).first()
        result.append({
            "id": log.id,
            "server_id": log.server_id,
            "template_id": log.template_id,
            "server_name": server.name if server else "Unknown",
            "template_name": template.name if template else "Unknown",
            "cpu_usage": log.cpu_usage,
            "ram_usage": log.ram_usage,
            "disk_usage": log.disk_usage,
            "status": log.status,
            "command_output": log.command_output,
            "checked_at": log.checked_at.isoformat() if log.checked_at else None,
        })
    return result


@router.get("/history")
def get_history(
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
    server_id: Optional[int] = None,
    status: Optional[str] = None,
    template_id: Optional[int] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    limit: int = Query(100, le=1000),
    offset: int = 0,
):
    q = db.query(MonitoringLog)
    if server_id:
        q = q.filter(MonitoringLog.server_id == server_id)
    if status:
        q = q.filter(MonitoringLog.status == status)
    if template_id:
        q = q.filter(MonitoringLog.template_id == template_id)
    if date_from:
        q = q.filter(MonitoringLog.checked_at >= datetime.fromisoformat(date_from))
    if date_to:
        q = q.filter(MonitoringLog.checked_at <= datetime.fromisoformat(date_to))

    total = q.count()
    logs = q.order_by(desc(MonitoringLog.checked_at)).offset(offset).limit(limit).all()

    result = []
    for log in logs:
        server = db.query(Server).filter(Server.id == log.server_id).first()
        template = db.query(Template).filter(Template.id == log.template_id).first()
        result.append({
            "id": log.id,
            "server_name": server.name if server else "Unknown",
            "template_name": template.name if template else "Unknown",
            "cpu_usage": log.cpu_usage,
            "ram_usage": log.ram_usage,
            "disk_usage": log.disk_usage,
            "status": log.status,
            "command_output": log.command_output,
            "checked_at": log.checked_at.isoformat() if log.checked_at else None,
        })
    return {"total": total, "logs": result}


@router.get("/chart-data")
def get_chart_data(
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
    server_id: Optional[int] = None,
    limit: int = 50,
):
    q = db.query(MonitoringLog)
    if server_id:
        q = q.filter(MonitoringLog.server_id == server_id)
    logs = q.order_by(desc(MonitoringLog.checked_at)).limit(limit).all()
    logs = list(reversed(logs))
    return [
        {
            "time": log.checked_at.strftime("%H:%M") if log.checked_at else "",
            "cpu": log.cpu_usage,
            "ram": log.ram_usage,
            "disk": log.disk_usage,
            "status": log.status,
        }
        for log in logs
    ]


@router.get("/export/csv")
def export_csv(
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
    server_id: Optional[int] = None,
    status: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
):
    q = db.query(MonitoringLog)
    if server_id:
        q = q.filter(MonitoringLog.server_id == server_id)
    if status:
        q = q.filter(MonitoringLog.status == status)
    if date_from:
        q = q.filter(MonitoringLog.checked_at >= datetime.fromisoformat(date_from))
    if date_to:
        q = q.filter(MonitoringLog.checked_at <= datetime.fromisoformat(date_to))
    logs = q.order_by(desc(MonitoringLog.checked_at)).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "Server", "Template", "CPU%", "RAM%", "Disk%", "Status", "Output", "Checked At"])
    for log in logs:
        server = db.query(Server).filter(Server.id == log.server_id).first()
        template = db.query(Template).filter(Template.id == log.template_id).first()
        writer.writerow([
            log.id,
            server.name if server else "",
            template.name if template else "",
            log.cpu_usage,
            log.ram_usage,
            log.disk_usage,
            log.status,
            log.command_output,
            log.checked_at,
        ])
    output.seek(0)
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode()),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=monitoring_export.csv"},
    )


@router.delete("/logs")
def delete_logs(db: Session = Depends(get_db), _=Depends(require_admin)):
    db.query(MonitoringLog).delete()
    db.commit()
    return {"message": "All logs deleted"}
