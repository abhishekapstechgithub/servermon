"""
Core monitoring execution service.
Handles SSH checks, resource collection, status determination,
alert history recording, and WebSocket broadcasts.
"""
import asyncio
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from sqlalchemy import func as sqlfunc
from app.models.template import Assignment
from app.models.monitoring import MonitoringLog, AlertHistory
from app.models.server import Server
from app.models.template import Template
from app.services.ssh_service import run_command, get_resource_usage, check_condition
from app.utils.encryption import decrypt_value
from app.utils.logger import get_logger

logger = get_logger(__name__)

_previous_statuses: dict = {}


def _effective_thresholds(assignment: Assignment) -> tuple[float, float, float]:
    """Return (cpu, ram, disk) thresholds: override if set, else server default."""
    server = assignment.server
    cpu = assignment.cpu_override if assignment.cpu_override is not None else server.cpu_threshold
    ram = assignment.ram_override if assignment.ram_override is not None else server.ram_threshold
    disk = assignment.disk_override if assignment.disk_override is not None else server.disk_threshold
    return cpu, ram, disk


def determine_status(
    service_ok: bool,
    cpu: float | None,
    ram: float | None,
    disk: float | None,
    cpu_thresh: float,
    ram_thresh: float,
    disk_thresh: float,
) -> str:
    if not service_ok:
        return "CRITICAL"

    critical = warning = False

    if cpu is not None:
        if cpu >= cpu_thresh + 10:
            critical = True
        elif cpu >= cpu_thresh:
            warning = True

    if ram is not None:
        if ram >= ram_thresh + 10:
            critical = True
        elif ram >= ram_thresh:
            warning = True

    if disk is not None and disk >= disk_thresh:
        critical = True

    if critical:
        return "CRITICAL"
    if warning:
        return "WARNING"
    return "OK"


def _record_alert_history(
    db: Session,
    assignment: Assignment,
    prev_status: str | None,
    new_status: str,
    alert_type: str,
):
    """Insert alert_history row. Dedup: skip if last entry is identical."""
    last = (
        db.query(AlertHistory)
        .filter(AlertHistory.assignment_id == assignment.id)
        .order_by(AlertHistory.timestamp.desc())
        .first()
    )
    if last and last.current_status == new_status and last.alert_type == alert_type:
        return  # duplicate — skip
    ah = AlertHistory(
        server_id=assignment.server_id,
        template_id=assignment.template_id,
        assignment_id=assignment.id,
        previous_status=prev_status,
        current_status=new_status,
        alert_type=alert_type,
        acknowledged=False,
    )
    db.add(ah)
    db.commit()


def run_assignment_check(db: Session, assignment: Assignment):
    server = assignment.server
    template = assignment.template

    # Feature 6 — Maintenance mode: run checks but flag status
    if server.maintenance_mode:
        log = MonitoringLog(
            server_id=server.id,
            template_id=template.id,
            assignment_id=assignment.id,
            command_output="[MAINTENANCE MODE]",
            status="MAINTENANCE",
            checked_at=datetime.utcnow(),
        )
        db.add(log)
        db.commit()
        db.refresh(log)
        logger.info(f"Check [{server.name}:{template.name}] => MAINTENANCE")
        return log, "MAINTENANCE"

    password = decrypt_value(server.encrypted_password)

    ssh_ok, output = run_command(server.host, server.port, server.username, password, template.command)

    service_ok = ssh_ok
    if ssh_ok and template.expected_output:
        service_ok = check_condition(output, template.expected_output, template.condition)

    resources = {"cpu": None, "ram": None, "disk": None}
    if ssh_ok:
        resources = get_resource_usage(server.host, server.port, server.username, password)

    # Feature 4 — effective thresholds (override or server default)
    cpu_t, ram_t, disk_t = _effective_thresholds(assignment)

    status = determine_status(
        service_ok,
        resources["cpu"], resources["ram"], resources["disk"],
        cpu_t, ram_t, disk_t,
    )

    log = MonitoringLog(
        server_id=server.id,
        template_id=template.id,
        assignment_id=assignment.id,
        command_output=output,
        cpu_usage=resources["cpu"],
        ram_usage=resources["ram"],
        disk_usage=resources["disk"],
        status=status,
        checked_at=datetime.utcnow(),
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    # Feature 2 — Record alert history on status change
    prev = _previous_statuses.get(assignment.id)
    if prev != status:
        if status in ("WARNING", "CRITICAL"):
            _record_alert_history(db, assignment, prev, status, "TRIGGERED")
        elif status == "OK" and prev in ("WARNING", "CRITICAL"):
            _record_alert_history(db, assignment, prev, status, "RECOVERED")

    logger.info(f"Check [{server.name}:{template.name}] => {status}")
    return log, status


def check_escalations(db: Session):
    """Feature 7 — Escalate unacknowledged CRITICAL alerts past delay threshold."""
    from app.models.settings import EmailSettings
    es = db.query(EmailSettings).first()
    if not es or not es.escalation_email:
        return

    delay = timedelta(minutes=es.escalation_delay_minutes or 30)
    cutoff = datetime.utcnow() - delay

    unacked = (
        db.query(AlertHistory)
        .filter(
            AlertHistory.current_status == "CRITICAL",
            AlertHistory.acknowledged == False,
            AlertHistory.alert_type == "TRIGGERED",
            AlertHistory.timestamp <= cutoff,
        )
        .all()
    )

    for ah in unacked:
        # Only escalate once
        already = (
            db.query(AlertHistory)
            .filter(
                AlertHistory.assignment_id == ah.assignment_id,
                AlertHistory.alert_type == "ESCALATED",
            )
            .first()
        )
        if already:
            continue

        _record_alert_history(db, ah.assignment, ah.current_status, ah.current_status, "ESCALATED")

        # Send escalation email
        try:
            from app.services.email_service import send_alert_email
            server = db.query(Server).filter(Server.id == ah.server_id).first()
            subject = f"🔴 ESCALATION: {server.name if server else ah.server_id} still CRITICAL"
            body = f"""
            <h2 style="color:darkred">⚠️ ESCALATION ALERT</h2>
            <p>This CRITICAL alert has been unacknowledged for over {es.escalation_delay_minutes} minutes.</p>
            <table>
                <tr><td><b>Server:</b></td><td>{server.name if server else ah.server_id}</td></tr>
                <tr><td><b>Status:</b></td><td>CRITICAL</td></tr>
                <tr><td><b>Since:</b></td><td>{ah.timestamp}</td></tr>
            </table>
            """
            loop = asyncio.new_event_loop()
            loop.run_until_complete(send_alert_email(db, subject, body, override_to=es.escalation_email))
            loop.close()
        except Exception as e:
            logger.error(f"Escalation email failed: {e}")
