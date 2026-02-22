from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models.template import Assignment
from app.services.monitoring_service import run_assignment_check, _previous_statuses
from app.utils.logger import get_logger
import asyncio

logger = get_logger(__name__)

scheduler = BackgroundScheduler()
_assignment_last_run: dict = {}


def check_all_assignments():
    db: Session = SessionLocal()
    try:
        assignments = db.query(Assignment).all()
        now = datetime.utcnow()
        for assignment in assignments:
            last_run = _assignment_last_run.get(assignment.id)
            interval = timedelta(minutes=assignment.interval_minutes)
            if last_run is None or (now - last_run) >= interval:
                try:
                    log, new_status = run_assignment_check(db, assignment)
                    prev_status = _previous_statuses.get(assignment.id)

                    # Alert logic
                    if assignment.alert_enabled:
                        key = assignment.id
                        if new_status in ("WARNING", "CRITICAL") and prev_status != new_status:
                            # Fire alert (async in background thread)
                            _send_alert_sync(db, assignment, log, new_status)
                        elif new_status == "OK" and prev_status in ("WARNING", "CRITICAL") and assignment.recovery_alert:
                            _send_recovery_sync(db, assignment, log)

                    _previous_statuses[assignment.id] = new_status
                    _assignment_last_run[assignment.id] = now
                except Exception as e:
                    logger.error(f"Assignment {assignment.id} check failed: {e}")
    finally:
        db.close()


def _send_alert_sync(db, assignment, log, status):
    """Send alert email synchronously from background thread."""
    try:
        from app.services.email_service import send_alert_email
        server = assignment.server
        template = assignment.template
        subject = f"🚨 [{status}] {server.name} - {template.name}"
        body = f"""
        <h2 style="color:{'red' if status == 'CRITICAL' else 'orange'}">
            {status}: {server.name} - {template.name}
        </h2>
        <table>
            <tr><td><b>Server:</b></td><td>{server.name} ({server.host})</td></tr>
            <tr><td><b>Status:</b></td><td>{status}</td></tr>
            <tr><td><b>CPU:</b></td><td>{log.cpu_usage}%</td></tr>
            <tr><td><b>RAM:</b></td><td>{log.ram_usage}%</td></tr>
            <tr><td><b>Disk:</b></td><td>{log.disk_usage}%</td></tr>
            <tr><td><b>Output:</b></td><td><pre>{log.command_output}</pre></td></tr>
            <tr><td><b>Time:</b></td><td>{log.checked_at}</td></tr>
        </table>
        """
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
        <h2 style="color:green">✅ RECOVERY: {server.name} - {template.name}</h2>
        <p>Service has returned to <b>OK</b> status at {log.checked_at}</p>
        """
        loop = asyncio.new_event_loop()
        loop.run_until_complete(send_alert_email(db, subject, body))
        loop.close()
    except Exception as e:
        logger.error(f"Recovery email failed: {e}")


def start_scheduler():
    if not scheduler.running:
        scheduler.add_job(check_all_assignments, IntervalTrigger(minutes=1), id="monitor_job", replace_existing=True)
        scheduler.start()
        logger.info("Scheduler started")


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown()
        logger.info("Scheduler stopped")
