from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.models.template import Template, Assignment
from app.schemas.template import (
    TemplateCreate, TemplateUpdate, TemplateResponse,
    AssignmentCreate, AssignmentUpdate, AssignmentResponse
)
from app.auth.auth import require_admin, get_current_user

router = APIRouter(prefix="/api/templates", tags=["templates"])


@router.get("", response_model=List[TemplateResponse])
@router.get("/", response_model=List[TemplateResponse], include_in_schema=False)
def list_templates(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.query(Template).all()


@router.post("", response_model=TemplateResponse)
@router.post("/", response_model=TemplateResponse, include_in_schema=False)
def create_template(body: TemplateCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    tmpl = Template(**body.model_dump())
    db.add(tmpl)
    db.commit()
    db.refresh(tmpl)
    return tmpl


@router.put("/{template_id}", response_model=TemplateResponse)
def update_template(template_id: int, body: TemplateUpdate, db: Session = Depends(get_db), _=Depends(require_admin)):
    tmpl = db.query(Template).filter(Template.id == template_id).first()
    if not tmpl:
        raise HTTPException(status_code=404, detail="Template not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(tmpl, k, v)
    db.commit()
    db.refresh(tmpl)
    return tmpl


@router.delete("/{template_id}")
def delete_template(template_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    tmpl = db.query(Template).filter(Template.id == template_id).first()
    if not tmpl:
        raise HTTPException(status_code=404, detail="Template not found")
    db.delete(tmpl)
    db.commit()
    return {"message": "Deleted"}


# Assignments
assign_router = APIRouter(prefix="/api/assignments", tags=["assignments"])


def _enrich_assignment(a):
    return {
        "id": a.id,
        "server_id": a.server_id,
        "template_id": a.template_id,
        "interval_minutes": a.interval_minutes,
        "alert_enabled": a.alert_enabled,
        "recovery_alert": a.recovery_alert,
        "cpu_override": a.cpu_override,
        "ram_override": a.ram_override,
        "disk_override": a.disk_override,
        "created_at": a.created_at.isoformat() if a.created_at else None,
        "server_name": a.server.name if a.server else None,
        "template_name": a.template.name if a.template else None,
    }


@assign_router.get("")
@assign_router.get("/")
def list_assignments(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return [_enrich_assignment(a) for a in db.query(Assignment).all()]


@assign_router.post("")
@assign_router.post("/")
def create_assignment(body: AssignmentCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    assignment = Assignment(**body.model_dump())
    db.add(assignment)
    db.commit()
    db.refresh(assignment)
    return _enrich_assignment(assignment)


@assign_router.put("/{assignment_id}")
def update_assignment(assignment_id: int, body: AssignmentUpdate, db: Session = Depends(get_db), _=Depends(require_admin)):
    a = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(a, k, v)
    db.commit()
    db.refresh(a)
    return _enrich_assignment(a)


@assign_router.delete("/{assignment_id}")
def delete_assignment(assignment_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    a = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found")
    db.delete(a)
    db.commit()
    return {"message": "Deleted"}
