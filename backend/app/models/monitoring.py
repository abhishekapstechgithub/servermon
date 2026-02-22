from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Boolean, Index
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class MonitoringLog(Base):
    __tablename__ = "monitoring_logs"

    id = Column(Integer, primary_key=True, index=True)
    server_id = Column(Integer, ForeignKey("servers.id"), nullable=False, index=True)
    template_id = Column(Integer, ForeignKey("templates.id"), nullable=False, index=True)
    assignment_id = Column(Integer, ForeignKey("assignments.id"), nullable=True)
    command_output = Column(String, nullable=True)
    cpu_usage = Column(Float, nullable=True)
    ram_usage = Column(Float, nullable=True)
    disk_usage = Column(Float, nullable=True)
    status = Column(String, default="OK", index=True)  # OK / WARNING / CRITICAL / MAINTENANCE
    checked_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    server = relationship("Server", back_populates="monitoring_logs")
    assignment = relationship("Assignment", back_populates="monitoring_logs")

    __table_args__ = (
        Index("ix_logs_server_checked", "server_id", "checked_at"),
        Index("ix_logs_status_checked", "status", "checked_at"),
    )


# Feature 2 — Alert History
class AlertHistory(Base):
    __tablename__ = "alert_history"

    id = Column(Integer, primary_key=True, index=True)
    server_id = Column(Integer, ForeignKey("servers.id"), nullable=False, index=True)
    template_id = Column(Integer, ForeignKey("templates.id"), nullable=False)
    assignment_id = Column(Integer, ForeignKey("assignments.id"), nullable=True)
    previous_status = Column(String, nullable=True)
    current_status = Column(String, nullable=False)
    alert_type = Column(String, nullable=False)  # TRIGGERED / RECOVERED / ESCALATED
    # Feature 3 — Acknowledgement
    acknowledged = Column(Boolean, default=False)
    acknowledged_by = Column(String, nullable=True)
    ack_comment = Column(String, nullable=True)
    acknowledged_at = Column(DateTime(timezone=True), nullable=True)
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    server = relationship("Server", back_populates="alert_history")
    assignment = relationship("Assignment", back_populates="alert_history")
