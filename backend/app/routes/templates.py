from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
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


@assign_router.get("", response_model=List[AssignmentResponse])
@assign_router.get("/", response_model=List[AssignmentResponse], include_in_schema=False)
def list_assignments(db: Session = Depends(get_db), _=Depends(get_current_user)):
    assignments = db.query(Assignment).all()
    result = []
    for a in assignments:
        r = AssignmentResponse.model_validate(a)
        r.server_name = a.server.name if a.server else None
        r.template_name = a.template.name if a.template else None
        result.append(r)
    return result


@assign_router.post("", response_model=AssignmentResponse)
@assign_router.post("/", response_model=AssignmentResponse, include_in_schema=False)
def create_assignment(body: AssignmentCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    assignment = Assignment(**body.model_dump())
    db.add(assignment)
    db.commit()
    db.refresh(assignment)
    r = AssignmentResponse.model_validate(assignment)
    r.server_name = assignment.server.name if assignment.server else None
    r.template_name = assignment.template.name if assignment.template else None
    return r


@assign_router.put("/{assignment_id}", response_model=AssignmentResponse)
def update_assignment(assignment_id: int, body: AssignmentUpdate, db: Session = Depends(get_db), _=Depends(require_admin)):
    a = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(a, k, v)
    db.commit()
    db.refresh(a)
    r = AssignmentResponse.model_validate(a)
    r.server_name = a.server.name if a.server else None
    r.template_name = a.template.name if a.template else None
    return r


@assign_router.delete("/{assignment_id}")
def delete_assignment(assignment_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    a = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found")
    db.delete(a)
    db.commit()
    return {"message": "Deleted"}
