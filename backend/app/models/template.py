from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Float
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class Template(Base):
    __tablename__ = "templates"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    command = Column(String, nullable=False)
    expected_output = Column(String, nullable=True)
    condition = Column(String, default="contains")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    assignments = relationship("Assignment", back_populates="template", cascade="all, delete-orphan")


class Assignment(Base):
    __tablename__ = "assignments"

    id = Column(Integer, primary_key=True, index=True)
    server_id = Column(Integer, ForeignKey("servers.id"), nullable=False)
    template_id = Column(Integer, ForeignKey("templates.id"), nullable=False)
    interval_minutes = Column(Integer, default=5)
    alert_enabled = Column(Boolean, default=True)
    recovery_alert = Column(Boolean, default=True)
    # Feature 4 — Per-template threshold overrides (None = use server default)
    cpu_override = Column(Float, nullable=True)
    ram_override = Column(Float, nullable=True)
    disk_override = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    server = relationship("Server", back_populates="assignments")
    template = relationship("Template", back_populates="assignments")
    monitoring_logs = relationship("MonitoringLog", back_populates="assignment")
    alert_history = relationship("AlertHistory", back_populates="assignment")
