from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text
from sqlalchemy.sql import func
from app.database import Base


class EmailSettings(Base):
    __tablename__ = "email_settings"

    id = Column(Integer, primary_key=True, index=True)
    smtp_host = Column(String, nullable=False)
    smtp_port = Column(Integer, default=587)
    email_address = Column(String, nullable=False)
    encrypted_password = Column(String, nullable=False)
    use_tls = Column(Boolean, default=True)
    alert_recipients = Column(String, default="")
    # Feature 7 — Escalation
    escalation_email = Column(String, nullable=True)
    escalation_delay_minutes = Column(Integer, default=30)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    action = Column(String, nullable=False)
    performed_by = Column(String, nullable=False)
    details = Column(String, nullable=True)
    # Feature 11 — Enhanced audit
    entity_type = Column(String, nullable=True)
    entity_id = Column(Integer, nullable=True)
    ip_address = Column(String, nullable=True)
    metadata_json = Column(Text, nullable=True)
    timestamp = Column(DateTime(timezone=True), server_default=func.now(), index=True)
