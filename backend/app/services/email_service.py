import aiosmtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional
from sqlalchemy.orm import Session
from app.models.settings import EmailSettings
from app.utils.encryption import decrypt_value
from app.utils.logger import get_logger

logger = get_logger(__name__)


def get_email_settings(db: Session) -> Optional[EmailSettings]:
    return db.query(EmailSettings).first()


async def send_alert_email(
    db: Session,
    subject: str,
    body: str,
    override_to: Optional[str] = None,
) -> bool:
    es = get_email_settings(db)
    if not es:
        logger.warning("No email settings configured")
        return False

    if override_to:
        recipients = [override_to]
    else:
        recipients = [r.strip() for r in es.alert_recipients.split(",") if r.strip()]
        if not recipients:
            recipients = [es.email_address]

    try:
        password = decrypt_value(es.encrypted_password)
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = es.email_address
        msg["To"] = ", ".join(recipients)
        msg.attach(MIMEText(body, "html"))

        await aiosmtplib.send(
            msg,
            hostname=es.smtp_host,
            port=es.smtp_port,
            username=es.email_address,
            password=password,
            use_tls=not es.use_tls,
            start_tls=es.use_tls,
        )
        logger.info(f"Email sent to {recipients}: {subject}")
        return True
    except Exception as e:
        logger.error(f"Email send failed: {e}")
        return False


async def send_test_email(db: Session) -> dict:
    es = get_email_settings(db)
    if not es:
        return {"success": False, "message": "No email settings configured"}
    success = await send_alert_email(
        db,
        subject="ServerMon Test Email",
        body="<h2>✅ Test email from ServerMon</h2><p>Your email configuration is working correctly.</p>"
    )
    return {"success": success, "message": "Email sent successfully" if success else "Email send failed"}
