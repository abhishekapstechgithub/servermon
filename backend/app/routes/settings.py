from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.settings import EmailSettings, AuditLog
from app.schemas.monitoring import EmailSettingsCreate, EmailSettingsResponse
from app.auth.auth import require_admin
from app.utils.encryption import encrypt_value
from app.services.email_service import send_test_email

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("/email", response_model=EmailSettingsResponse)
def get_email_settings(db: Session = Depends(get_db), _=Depends(require_admin)):
    es = db.query(EmailSettings).first()
    if not es:
        raise HTTPException(status_code=404, detail="Email settings not configured")
    return es


@router.post("/email", response_model=EmailSettingsResponse)
def save_email_settings(body: EmailSettingsCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    es = db.query(EmailSettings).first()
    if es:
        es.smtp_host = body.smtp_host
        es.smtp_port = body.smtp_port
        es.email_address = body.email_address
        es.encrypted_password = encrypt_value(body.password)
        es.use_tls = body.use_tls
        es.alert_recipients = body.alert_recipients
    else:
        es = EmailSettings(
            smtp_host=body.smtp_host,
            smtp_port=body.smtp_port,
            email_address=body.email_address,
            encrypted_password=encrypt_value(body.password),
            use_tls=body.use_tls,
            alert_recipients=body.alert_recipients,
        )
        db.add(es)
    db.commit()
    db.refresh(es)
    return es


@router.post("/email/test")
async def test_email(db: Session = Depends(get_db), _=Depends(require_admin)):
    result = await send_test_email(db)
    return result


@router.get("/audit-logs")
def get_audit_logs(db: Session = Depends(get_db), _=Depends(require_admin)):
    return db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(100).all()
