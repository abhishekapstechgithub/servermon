from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class TemplateCreate(BaseModel):
    name: str
    command: str
    expected_output: Optional[str] = None
    condition: str = "contains"


class TemplateUpdate(BaseModel):
    name: Optional[str] = None
    command: Optional[str] = None
    expected_output: Optional[str] = None
    condition: Optional[str] = None


class TemplateResponse(BaseModel):
    id: int
    name: str
    command: str
    expected_output: Optional[str]
    condition: str
    created_at: datetime

    class Config:
        from_attributes = True


class AssignmentCreate(BaseModel):
    server_id: int
    template_id: int
    interval_minutes: int = 5
    alert_enabled: bool = True
    recovery_alert: bool = True
    # Feature 4 — per-template threshold overrides
    cpu_override: Optional[float] = None
    ram_override: Optional[float] = None
    disk_override: Optional[float] = None


class AssignmentUpdate(BaseModel):
    interval_minutes: Optional[int] = None
    alert_enabled: Optional[bool] = None
    recovery_alert: Optional[bool] = None
    cpu_override: Optional[float] = None
    ram_override: Optional[float] = None
    disk_override: Optional[float] = None


class AssignmentResponse(BaseModel):
    id: int
    server_id: int
    template_id: int
    interval_minutes: int
    alert_enabled: bool
    recovery_alert: bool
    cpu_override: Optional[float] = None
    ram_override: Optional[float] = None
    disk_override: Optional[float] = None
    created_at: Optional[datetime] = None
    server_name: Optional[str] = None
    template_name: Optional[str] = None

    class Config:
        from_attributes = True
