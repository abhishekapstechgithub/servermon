from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Boolean, Index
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
    # Feature 6 — Maintenance Mode
    maintenance_mode = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    assignments = relationship("Assignment", back_populates="server", cascade="all, delete-orphan")
    monitoring_logs = relationship("MonitoringLog", back_populates="server", cascade="all, delete-orphan")
    alert_history = relationship("AlertHistory", back_populates="server", cascade="all, delete-orphan")
    tag_mappings = relationship("ServerTagMapping", back_populates="server", cascade="all, delete-orphan")


# Feature 5 — Server Tags
class ServerTag(Base):
    __tablename__ = "server_tags"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, unique=True)
    color = Column(String, default="#22d3ee")  # hex color
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    mappings = relationship("ServerTagMapping", back_populates="tag", cascade="all, delete-orphan")


class ServerTagMapping(Base):
    __tablename__ = "server_tag_mapping"

    id = Column(Integer, primary_key=True, index=True)
    server_id = Column(Integer, ForeignKey("servers.id"), nullable=False)
    tag_id = Column(Integer, ForeignKey("server_tags.id"), nullable=False)

    server = relationship("Server", back_populates="tag_mappings")
    tag = relationship("ServerTag", back_populates="mappings")
