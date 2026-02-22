from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class MonitoringLogResponse(BaseModel):
    id: int
    server_id: int
    template_id: int
    assignment_id: Optional[int]
    command_output: Optional[str]
    cpu_usage: Optional[float]
    ram_usage: Optional[float]
    disk_usage: Optional[float]
    status: str
    checked_at: datetime
    server_name: Optional[str] = None
    template_name: Optional[str] = None

    class Config:
        from_attributes = True


class DashboardSummary(BaseModel):
    total_servers: int
    ok_count: int
    warning_count: int
    critical_count: int
    maintenance_count: int
    active_alerts: int
    unacked_alerts: int


class EmailSettingsCreate(BaseModel):
    smtp_host: str
    smtp_port: int = 587
    email_address: str
    password: str
    use_tls: bool = True
    alert_recipients: str = ""
    escalation_email: Optional[str] = None
    escalation_delay_minutes: int = 30


class EmailSettingsResponse(BaseModel):
    id: int
    smtp_host: str
    smtp_port: int
    email_address: str
    use_tls: bool
    alert_recipients: str
    escalation_email: Optional[str]
    escalation_delay_minutes: int
    updated_at: datetime

    class Config:
        from_attributes = True
