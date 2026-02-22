import asyncio
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models.template import Assignment
from app.services.monitoring_service import run_assignment_check, _previous_statuses, check_escalations
from app.utils.logger import get_logger

logger = get_logger(__name__)

scheduler = BackgroundScheduler()
_assignment_last_run: dict = {}
_scheduler_last_run: datetime = None


def _broadcast_sync(data: dict):
    """Run async broadcast from sync context."""
    try:
        from app.services.websocket_manager import manager
        loop = asyncio.new_event_loop()
        loop.run_until_complete(manager.broadcast(data))
        loop.close()
    except Exception as e:
        logger.debug(f"WS broadcast failed: {e}")


def check_all_assignments():
    global _scheduler_last_run
    _scheduler_last_run = datetime.utcnow()

    db: Session = SessionLocal()
    try:
        assignments = db.query(Assignment).all()
        now = datetime.utcnow()
        updated_logs = []

        for assignment in assignments:
            last_run = _assignment_last_run.get(assignment.id)
            interval = timedelta(minutes=assignment.interval_minutes)
            if last_run is not None and (now - last_run) < interval:
                continue

            try:
                log, new_status = run_assignment_check(db, assignment)
                prev_status = _previous_statuses.get(assignment.id)

                # Email alerts (skip during MAINTENANCE)
                if assignment.alert_enabled and new_status != "MAINTENANCE":
                    if new_status in ("WARNING", "CRITICAL") and prev_status != new_status:
                        _send_alert_sync(db, assignment, log, new_status)
                    elif new_status == "OK" and prev_status in ("WARNING", "CRITICAL") and assignment.recovery_alert:
                        _send_recovery_sync(db, assignment, log)

                _previous_statuses[assignment.id] = new_status
                _assignment_last_run[assignment.id] = now

                # Collect for WS broadcast
                updated_logs.append({
                    "id": log.id,
                    "server_id": log.server_id,
                    "server_name": assignment.server.name,
                    "template_name": assignment.template.name,
                    "cpu_usage": log.cpu_usage,
                    "ram_usage": log.ram_usage,
                    "disk_usage": log.disk_usage,
                    "status": log.status,
                    "checked_at": log.checked_at.isoformat() if log.checked_at else None,
                })
            except Exception as e:
                logger.error(f"Assignment {assignment.id} check failed: {e}")

        # Feature 7 — check escalations
        try:
            check_escalations(db)
        except Exception as e:
            logger.error(f"Escalation check failed: {e}")

        # Feature 1 — WebSocket broadcast
        if updated_logs:
            _broadcast_sync({"type": "logs_update", "data": updated_logs})

    finally:
        db.close()


def _send_alert_sync(db, assignment, log, status):
    try:
        from app.services.email_service import send_alert_email
        server = assignment.server
        template = assignment.template
        subject = f"🚨 [{status}] {server.name} - {template.name}"
        color = "red" if status == "CRITICAL" else "orange"
        body = f"""
        <h2 style="color:{color}">{status}: {server.name} — {template.name}</h2>
        <table border="1" cellpadding="6" style="border-collapse:collapse">
            <tr><td><b>Server</b></td><td>{server.name} ({server.host})</td></tr>
            <tr><td><b>Status</b></td><td>{status}</td></tr>
            <tr><td><b>CPU</b></td><td>{log.cpu_usage}%</td></tr>
            <tr><td><b>RAM</b></td><td>{log.ram_usage}%</td></tr>
            <tr><td><b>Disk</b></td><td>{log.disk_usage}%</td></tr>
            <tr><td><b>Output</b></td><td><pre>{log.command_output}</pre></td></tr>
            <tr><td><b>Time</b></td><td>{log.checked_at}</td></tr>
        </table>"""
        loop = asyncio.new_event_loop()
        loop.run_until_complete(send_alert_email(db, subject, body))
        loop.close()
    except Exception as e:
        logger.error(f"Alert email failed: {e}")


def _send_recovery_sync(db, assignment, log):
    try:
        from app.services.email_service import send_alert_email
        server = assignment.server
        template = assignment.template
        subject = f"✅ [RECOVERY] {server.name} - {template.name}"
        body = f"""
        <h2 style="color:green">✅ RECOVERY: {server.name} — {template.name}</h2>
        <p>Service returned to <b>OK</b> at {log.checked_at}</p>"""
        loop = asyncio.new_event_loop()
        loop.run_until_complete(send_alert_email(db, subject, body))
        loop.close()
    except Exception as e:
        logger.error(f"Recovery email failed: {e}")


def get_scheduler_status() -> dict:
    return {
        "running": scheduler.running,
        "last_run": _scheduler_last_run.isoformat() if _scheduler_last_run else None,
        "jobs": len(scheduler.get_jobs()),
    }


def start_scheduler():
    if not scheduler.running:
        scheduler.add_job(
            check_all_assignments,
            IntervalTrigger(minutes=1),
            id="monitor_job",
            replace_existing=True,
        )
        scheduler.start()
        logger.info("Scheduler started")


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown()
        logger.info("Scheduler stopped")
