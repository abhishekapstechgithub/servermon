import asyncio
from datetime import datetime
from sqlalchemy.orm import Session
from app.models.template import Assignment
from app.models.monitoring import MonitoringLog
from app.models.server import Server
from app.models.template import Template
from app.services.ssh_service import run_command, get_resource_usage, check_condition
from app.utils.encryption import decrypt_value
from app.utils.logger import get_logger

logger = get_logger(__name__)

# Track previous statuses for recovery alerts
_previous_statuses: dict = {}


def determine_status(
    service_ok: bool,
    cpu: float | None,
    ram: float | None,
    disk: float | None,
    server: Server,
) -> str:
    if not service_ok:
        return "CRITICAL"

    critical = False
    warning = False

    if cpu is not None:
        if cpu >= server.cpu_threshold:
            if cpu >= server.cpu_threshold + 10:
                critical = True
            else:
                warning = True
    if ram is not None:
        if ram >= server.ram_threshold:
            if ram >= server.ram_threshold + 10:
                critical = True
            else:
                warning = True
    if disk is not None:
        if disk >= server.disk_threshold:
            critical = True

    if critical:
        return "CRITICAL"
    if warning:
        return "WARNING"
    return "OK"


def run_assignment_check(db: Session, assignment: Assignment) -> MonitoringLog:
    server = assignment.server
    template = assignment.template

    password = decrypt_value(server.encrypted_password)

    # Run template command
    ssh_ok, output = run_command(server.host, server.port, server.username, password, template.command)

    service_ok = ssh_ok
    if ssh_ok and template.expected_output:
        service_ok = check_condition(output, template.expected_output, template.condition)

    # Get resource usage
    resources = {"cpu": None, "ram": None, "disk": None}
    if ssh_ok:
        resources = get_resource_usage(server.host, server.port, server.username, password)

    status = determine_status(service_ok, resources["cpu"], resources["ram"], resources["disk"], server)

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

    logger.info(f"Check [{server.name}:{template.name}] => {status}")
    return log, status
