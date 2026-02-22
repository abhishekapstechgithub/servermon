"""
Feature 5 — Server tagging system.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from pydantic import BaseModel
from app.database import get_db
from app.models.server import ServerTag, ServerTagMapping
from app.auth.auth import require_admin, get_current_user

router = APIRouter(prefix="/api/tags", tags=["tags"])


class TagCreate(BaseModel):
    name: str
    color: str = "#22d3ee"


class TagAssign(BaseModel):
    tag_ids: List[int]


@router.get("")
@router.get("/")
def list_tags(db: Session = Depends(get_db), _=Depends(get_current_user)):
    tags = db.query(ServerTag).all()
    return [{"id": t.id, "name": t.name, "color": t.color} for t in tags]


@router.post("")
@router.post("/")
def create_tag(body: TagCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    existing = db.query(ServerTag).filter(ServerTag.name == body.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Tag name already exists")
    tag = ServerTag(name=body.name, color=body.color)
    db.add(tag)
    db.commit()
    db.refresh(tag)
    return {"id": tag.id, "name": tag.name, "color": tag.color}


@router.delete("/{tag_id}")
def delete_tag(tag_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    tag = db.query(ServerTag).filter(ServerTag.id == tag_id).first()
    if not tag:
        raise HTTPException(status_code=404, detail="Tag not found")
    db.delete(tag)
    db.commit()
    return {"message": "Deleted"}


@router.put("/server/{server_id}")
def assign_tags_to_server(
    server_id: int,
    body: TagAssign,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    """Replace all tags on a server."""
    db.query(ServerTagMapping).filter(ServerTagMapping.server_id == server_id).delete()
    for tag_id in body.tag_ids:
        db.add(ServerTagMapping(server_id=server_id, tag_id=tag_id))
    db.commit()
    return {"message": "Tags updated"}


@router.get("/server/{server_id}")
def get_server_tags(server_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    mappings = db.query(ServerTagMapping).filter(ServerTagMapping.server_id == server_id).all()
    return [{"id": m.tag.id, "name": m.tag.name, "color": m.tag.color} for m in mappings]
