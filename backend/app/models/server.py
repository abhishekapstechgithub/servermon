from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class Server(Base):
    __tablename__ = "servers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    host = Column(String, nullable=False)
    port = Column(Integer, default=22)
    username = Column(String, nullable=False)
    encrypted_password = Column(String, nullable=False)
    cpu_threshold = Column(Float, default=85.0)
    ram_threshold = Column(Float, default=85.0)
    disk_threshold = Column(Float, default=90.0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    assignments = relationship("Assignment", back_populates="server", cascade="all, delete-orphan")
    monitoring_logs = relationship("MonitoringLog", back_populates="server", cascade="all, delete-orphan")
