from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from typing import Optional
from app.database import get_db
from app.models.server import Server, ServerTagMapping, ServerTag
from app.schemas.server import ServerCreate, ServerUpdate
from app.auth.auth import require_admin, get_current_user
from app.utils.encryption import encrypt_value

router = APIRouter(prefix="/api/servers", tags=["servers"])


def _enrich_server(server, db):
    """Serialize server with its tags. Uses explicit join to avoid lazy-load errors."""
    mappings = (
        db.query(ServerTagMapping)
        .join(ServerTag, ServerTagMapping.tag_id == ServerTag.id)
        .filter(ServerTagMapping.server_id == server.id)
        .all()
    )
    tags = [{"id": m.tag.id, "name": m.tag.name, "color": m.tag.color} for m in mappings if m.tag]
    return {
        "id": server.id,
        "name": server.name,
        "host": server.host,
        "port": server.port,
        "username": server.username,
        "cpu_threshold": server.cpu_threshold,
        "ram_threshold": server.ram_threshold,
        "disk_threshold": server.disk_threshold,
        "maintenance_mode": bool(server.maintenance_mode),
        "created_at": server.created_at.isoformat() if server.created_at else None,
        "tags": tags,
    }


@router.get("")
@router.get("/")
def list_servers(
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
    tag_id: Optional[int] = None,
):
    q = db.query(Server)
    if tag_id:
        q = q.join(ServerTagMapping).filter(ServerTagMapping.tag_id == tag_id)
    return [_enrich_server(s, db) for s in q.all()]


@router.get("/{server_id}")
def get_server(server_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    server = db.query(Server).filter(Server.id == server_id).first()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    return _enrich_server(server, db)


@router.post("")
@router.post("/")
def create_server(body: ServerCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    server = Server(
        name=body.name,
        host=body.host,
        port=body.port,
        username=body.username,
        encrypted_password=encrypt_value(body.password),
        cpu_threshold=body.cpu_threshold,
        ram_threshold=body.ram_threshold,
        disk_threshold=body.disk_threshold,
        maintenance_mode=False,
    )
    db.add(server)
    db.commit()
    db.refresh(server)
    return _enrich_server(server, db)


@router.put("/{server_id}")
def update_server(server_id: int, body: ServerUpdate, db: Session = Depends(get_db), _=Depends(require_admin)):
    server = db.query(Server).filter(Server.id == server_id).first()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    for field, val in body.model_dump(exclude_none=True).items():
        if field == "password":
            server.encrypted_password = encrypt_value(val)
        else:
            setattr(server, field, val)
    db.commit()
    db.refresh(server)
    return _enrich_server(server, db)


@router.put("/{server_id}/maintenance")
def toggle_maintenance(server_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    server = db.query(Server).filter(Server.id == server_id).first()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    server.maintenance_mode = not bool(server.maintenance_mode)
    db.commit()
    return {"maintenance_mode": server.maintenance_mode}


@router.delete("/{server_id}")
def delete_server(server_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    server = db.query(Server).filter(Server.id == server_id).first()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    db.delete(server)
    db.commit()
    return {"message": "Deleted"}
