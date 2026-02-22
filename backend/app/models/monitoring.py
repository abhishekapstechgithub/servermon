from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class MonitoringLog(Base):
    __tablename__ = "monitoring_logs"

    id = Column(Integer, primary_key=True, index=True)
    server_id = Column(Integer, ForeignKey("servers.id"), nullable=False)
    template_id = Column(Integer, ForeignKey("templates.id"), nullable=False)
    assignment_id = Column(Integer, ForeignKey("assignments.id"), nullable=True)
    command_output = Column(String, nullable=True)
    cpu_usage = Column(Float, nullable=True)
    ram_usage = Column(Float, nullable=True)
    disk_usage = Column(Float, nullable=True)
    status = Column(String, default="OK")  # OK / WARNING / CRITICAL
    checked_at = Column(DateTime(timezone=True), server_default=func.now())

    server = relationship("Server", back_populates="monitoring_logs")
    assignment = relationship("Assignment", back_populates="monitoring_logs")
