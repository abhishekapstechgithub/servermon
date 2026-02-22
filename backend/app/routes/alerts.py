"""
Feature 2 & 3 — Alert history + acknowledgement routes.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import Optional
from datetime import datetime
from pydantic import BaseModel
from app.database import get_db
from app.models.monitoring import AlertHistory
from app.models.server import Server
from app.models.template import Template
from app.auth.auth import get_current_user
from app.models.user import User

router = APIRouter(prefix="/api/alerts", tags=["alerts"])


class AckRequest(BaseModel):
    comment: Optional[str] = None


@router.get("")
@router.get("/")
def list_alerts(
    db:           Session = Depends(get_db),
    _=            Depends(get_current_user),
    acknowledged: Optional[bool] = None,
    alert_type:   Optional[str]  = None,
    server_id:    Optional[int]  = None,
    limit:        int = 100,
    offset:       int = 0,
):
    try:
        q = db.query(AlertHistory)
        if acknowledged is not None:
            q = q.filter(AlertHistory.acknowledged == acknowledged)
        if alert_type:
            q = q.filter(AlertHistory.alert_type == alert_type)
        if server_id:
            q = q.filter(AlertHistory.server_id == server_id)

        total = q.count()
        items = q.order_by(desc(AlertHistory.timestamp)).offset(offset).limit(limit).all()

        result = []
        for ah in items:
            server   = db.query(Server).filter(Server.id == ah.server_id).first()
            template = db.query(Template).filter(Template.id == ah.template_id).first()
            result.append({
                "id":               ah.id,
                "server_id":        ah.server_id,
                "server_name":      server.name if server else "Unknown",
                "template_name":    template.name if template else "Unknown",
                "previous_status":  ah.previous_status,
                "current_status":   ah.current_status,
                "alert_type":       ah.alert_type,
                "acknowledged":     bool(ah.acknowledged),
                "acknowledged_by":  ah.acknowledged_by,
                "ack_comment":      ah.ack_comment,
                "acknowledged_at":  ah.acknowledged_at.isoformat() if ah.acknowledged_at else None,
                "timestamp":        ah.timestamp.isoformat() if ah.timestamp else None,
            })
        return {"total": total, "alerts": result}
    except Exception as e:
        # Table may not exist yet on first boot
        return {"total": 0, "alerts": [], "error": str(e)}


@router.put("/{alert_id}/acknowledge")
def acknowledge_alert(
    alert_id:     int,
    body:         AckRequest,
    db:           Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ah = db.query(AlertHistory).filter(AlertHistory.id == alert_id).first()
    if not ah:
        raise HTTPException(status_code=404, detail="Alert not found")
    ah.acknowledged    = True
    ah.acknowledged_by = current_user.username
    ah.ack_comment     = body.comment
    ah.acknowledged_at = datetime.utcnow()
    db.commit()
    return {"message": "Alert acknowledged"}


@router.put("/acknowledge-all")
def acknowledge_all(
    body:         AckRequest,
    db:           Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        now    = datetime.utcnow()
        alerts = db.query(AlertHistory).filter(AlertHistory.acknowledged == False).all()
        for ah in alerts:
            ah.acknowledged    = True
            ah.acknowledged_by = current_user.username
            ah.ack_comment     = body.comment
            ah.acknowledged_at = now
        db.commit()
        return {"message": f"Acknowledged {len(alerts)} alerts"}
    except Exception as e:
        return {"message": f"Error: {e}"}
