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


class AssignmentUpdate(BaseModel):
    interval_minutes: Optional[int] = None
    alert_enabled: Optional[bool] = None
    recovery_alert: Optional[bool] = None


class AssignmentResponse(BaseModel):
    id: int
    server_id: int
    template_id: int
    interval_minutes: int
    alert_enabled: bool
    recovery_alert: bool
    created_at: datetime
    server_name: Optional[str] = None
    template_name: Optional[str] = None

    class Config:
        from_attributes = True
